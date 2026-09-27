package com.gat.pacedive.relogio

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Erro com a mensagem que o servidor escreveu pra gente ler. */
class ErroDaApi(val status: Int, mensagem: String) : Exception(mensagem)

// Fala com a mesma API do celular. Sem a chave do app (ela fica no APK do
// celular): quem identifica o relógio é o token de sessão RESTRITO, e o
// servidor só aceita dele o que está em api/src/lib/relogio.ts.
class Api(private val sessao: Sessao) {
    private val base = BuildConfig.API_URL

    suspend fun get(caminho: String): String = pedir("GET", caminho, null)

    suspend fun enviar(metodo: String, caminho: String, corpo: JSONObject): String =
        pedir(metodo, caminho, corpo.toString())

    /** Troca o código de 6 dígitos (que o celular mostrou) por uma sessão. */
    suspend fun parear(codigo: String): String {
        val resposta = JSONObject(pedir("POST", "/api/relogio/parear", JSONObject().put("codigo", codigo).toString(), semToken = true))
        sessao.token = resposta.getString("token")
        sessao.nome = resposta.optJSONObject("profile")?.optString("name")
        return sessao.nome ?: ""
    }

    suspend fun desconectar() {
        runCatching { pedir("DELETE", "/api/relogio/sessao", null) }
        sessao.sair()
    }

    private suspend fun pedir(metodo: String, caminho: String, corpo: String?, semToken: Boolean = false): String =
        withContext(Dispatchers.IO) {
            val c = URL(base + caminho).openConnection() as HttpURLConnection
            try {
                c.requestMethod = metodo
                c.connectTimeout = 12_000
                c.readTimeout = 15_000
                c.setRequestProperty("Content-Type", "application/json")
                if (!semToken) sessao.token?.let { c.setRequestProperty("x-profile-token", it) }
                if (corpo != null) {
                    c.doOutput = true
                    c.outputStream.use { it.write(corpo.toByteArray()) }
                }
                val status = c.responseCode
                val texto = (if (status in 200..299) c.inputStream else c.errorStream)
                    ?.bufferedReader()?.use { it.readText() } ?: ""
                if (status !in 200..299) {
                    val recado = runCatching { JSONObject(texto).optString("error") }.getOrNull()
                    // 401 = o relógio foi desconectado (pelo celular, troca de
                    // senha, ou venceu): apaga a sessão e volta pro pareamento.
                    if (status == 401 && !semToken) sessao.sair()
                    throw ErroDaApi(status, recado?.takeIf { it.isNotBlank() }?.replaceFirstChar { it.uppercase() }
                        ?: "Não consegui falar com o servidor ($status).")
                }
                texto
            } finally {
                c.disconnect()
            }
        }
}
