package expo.modules.leitorbanco

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

// A fila de notificações do banco que ainda não chegaram no servidor, e quem
// manda elas pra lá.
//
// Toda notificação entra primeiro na fila (guardada no aparelho) e só sai
// depois que o servidor respondeu. Sem internet, ou com o app deslogado, ela
// espera: vai na próxima notificação ou quando o app abrir.
//
// Quem entende o texto é o servidor (api/src/lib/notificacaoBanco.ts): aqui só
// se repassa título e texto. Assim uma regra nova não precisa de APK novo.
internal object Fila {
  private const val PREFS = "pacedive_leitor_banco"
  private const val MAXIMO = 200
  private val trava = Any()
  private val envio = Executors.newSingleThreadExecutor()

  /** O app avisa quando alguém lê o resultado (pro "+1" na barra). */
  @Volatile var aoEnviar: ((String) -> Unit)? = null

  private fun prefs(ctx: Context): SharedPreferences =
    ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun configurar(ctx: Context, url: String?, chave: String?, token: String?) {
    prefs(ctx).edit()
      .putString("url", url)
      .putString("chave", chave)
      .putString("token", token)
      .apply()
    if (token != null) enviar(ctx)
  }

  fun adicionar(ctx: Context, item: JSONObject) {
    synchronized(trava) {
      val p = prefs(ctx)
      val fila = JSONArray(p.getString("fila", "[]"))
      val chave = item.optString("chave")
      for (i in 0 until fila.length()) {
        if (fila.getJSONObject(i).optString("chave") == chave) return
      }
      fila.put(item)
      // Não cresce pra sempre se o app ficar muito tempo deslogado.
      while (fila.length() > MAXIMO) fila.remove(0)
      p.edit().putString("fila", fila.toString()).apply()
    }
  }

  fun pendentes(ctx: Context): Int = synchronized(trava) {
    JSONArray(prefs(ctx).getString("fila", "[]")).length()
  }

  /** Manda o que está na fila, uma de cada vez, numa linha de fundo. */
  fun enviar(ctx: Context) {
    val app = ctx.applicationContext
    envio.execute {
      val p = prefs(app)
      val url = p.getString("url", null) ?: return@execute
      val token = p.getString("token", null) ?: return@execute
      val chaveDoApp = p.getString("chave", null)
      while (true) {
        val item = synchronized(trava) {
          val fila = JSONArray(p.getString("fila", "[]"))
          if (fila.length() == 0) null else fila.getJSONObject(0)
        } ?: break
        val resposta = postar("$url/api/banco/notificacoes", chaveDoApp, token, item) ?: break
        val (codigo, corpo) = resposta
        // 5xx (servidor fora, tabela faltando) e 401 (deslogado): tenta depois.
        if (codigo >= 500 || codigo == 401) break
        // 2xx, ou 4xx (dado que o servidor nunca vai aceitar): sai da fila.
        synchronized(trava) {
          val fila = JSONArray(p.getString("fila", "[]"))
          val nova = JSONArray()
          for (i in 0 until fila.length()) {
            val x = fila.getJSONObject(i)
            if (x.optString("chave") != item.optString("chave")) nova.put(x)
          }
          p.edit().putString("fila", nova.toString()).apply()
        }
        if (codigo in 200..299) {
          val status = try { JSONObject(corpo).optString("status") } catch (e: Exception) { "" }
          aoEnviar?.invoke(status)
        }
      }
    }
  }

  private fun postar(endereco: String, chave: String?, token: String, item: JSONObject): Pair<Int, String>? {
    var conexao: HttpURLConnection? = null
    return try {
      conexao = (URL(endereco).openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = 15000
        readTimeout = 20000
        doOutput = true
        setRequestProperty("Content-Type", "application/json")
        setRequestProperty("x-profile-token", token)
        if (chave != null) setRequestProperty("x-api-key", chave)
      }
      conexao.outputStream.use { it.write(item.toString().toByteArray(Charsets.UTF_8)) }
      val codigo = conexao.responseCode
      val fluxo = if (codigo in 200..299) conexao.inputStream else conexao.errorStream
      val corpo = fluxo?.bufferedReader()?.use { it.readText() } ?: ""
      Pair(codigo, corpo)
    } catch (e: Exception) {
      null // sem internet: fica na fila
    } finally {
      conexao?.disconnect()
    }
  }
}
