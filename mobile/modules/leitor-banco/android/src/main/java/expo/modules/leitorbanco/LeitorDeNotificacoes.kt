package expo.modules.leitorbanco

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject

// O Android entrega aqui TODA notificação do aparelho, depois que o dono liga
// "Acesso a notificações" pro PaceDive. Só as dos apps de banco da lista são
// lidas; o resto é ignorado na hora, sem guardar nada.
//
// Funciona com o app fechado: quem mantém este serviço vivo é o próprio
// Android, enquanto a permissão estiver ligada.
class LeitorDeNotificacoes : NotificationListenerService() {

  companion object {
    /** Apps de banco lidos. Nubank = com.nu.production. */
    val BANCOS = setOf("com.nu.production")
  }

  override fun onListenerConnected() {
    super.onListenerConnected()
    // As que já estão na bandeja quando o leitor liga também entram (o
    // servidor reconhece as repetidas e não lança duas vezes).
    try {
      activeNotifications?.forEach { ler(it) }
    } catch (e: Exception) {
      // Sem acesso ainda: nada a fazer.
    }
  }

  override fun onNotificationPosted(sbn: StatusBarNotification) {
    ler(sbn)
  }

  private fun ler(sbn: StatusBarNotification) {
    if (sbn.packageName !in BANCOS) return
    val n = sbn.notification ?: return
    // O "resumo do grupo" (a linha "Nubank" que junta várias) não é uma
    // notificação de verdade.
    if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
    val extras = n.extras ?: return
    val titulo = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim() ?: ""
    val texto = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
      ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString()?.trim() ?: ""
    if (titulo.isEmpty() && texto.isEmpty()) return

    val item = JSONObject()
      .put("chave", "${sbn.packageName}|${sbn.key}|${sbn.postTime}|$titulo|$texto")
      .put("app", sbn.packageName)
      .put("titulo", titulo)
      .put("texto", texto)
      .put("quando", sbn.postTime)
    Fila.adicionar(this, item)
    Fila.enviar(this)
  }
}
