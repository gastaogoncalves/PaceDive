package expo.modules.leitorbanco

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// A ponte entre o app (JavaScript) e o leitor de notificações:
//  - temPermissao / abrirPermissao: o "Acesso a notificações" do Android;
//  - configurar: endereço, chave e sessão, pra o leitor falar com a API
//    sozinho mesmo com o app fechado (null = saiu da conta, para de enviar);
//  - evento "aoEnviar": com o app aberto, avisa que uma notificação virou
//    lançamento (e o app mostra o "+1" na barra).
class LeitorBancoModule : Module() {
  private val contexto: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("LeitorBanco")

    Events("aoEnviar")

    Function("temPermissao") {
      val ligados = Settings.Secure.getString(contexto.contentResolver, "enabled_notification_listeners") ?: ""
      val nosso = ComponentName(contexto, LeitorDeNotificacoes::class.java).flattenToString()
      ligados.split(":").any { it == nosso }
    }

    Function("abrirPermissao") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      contexto.startActivity(intent)
    }

    Function("configurar") { url: String?, chave: String?, token: String? ->
      Fila.configurar(contexto, url, chave, token)
    }

    Function("pendentes") {
      Fila.pendentes(contexto)
    }

    OnStartObserving("aoEnviar") {
      Fila.aoEnviar = { status -> sendEvent("aoEnviar", mapOf("status" to status)) }
    }

    OnStopObserving("aoEnviar") {
      Fila.aoEnviar = null
    }
  }
}
