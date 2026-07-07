package expo.modules.smsreceiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.provider.Telephony
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Listens for incoming SMS via a context-registered BroadcastReceiver and
// forwards the raw message body to JavaScript. Parsing/filtering happens on
// the JS side (SmsParser) so this stays a thin bridge.
//
// Note: a context-registered receiver only stays alive while the app
// process is alive (foreground or backgrounded) — it will not wake the app
// up from a fully killed state. That's an intentional tradeoff to avoid the
// complexity/permissions of a persistent foreground service.
class SmsReceiverModule : Module() {
  private var receiver: BroadcastReceiver? = null

  override fun definition() = ModuleDefinition {
    Name("SmsReceiver")

    Events("onSmsReceived")

    Function("startListening") {
      startListening()
    }

    Function("stopListening") {
      stopListening()
    }

    OnDestroy {
      stopListening()
    }
  }

  private fun startListening() {
    if (receiver != null) return
    val context = appContext.reactContext ?: return

    receiver = object : BroadcastReceiver() {
      override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

        // A single SMS can be delivered as multiple PDU parts; join them.
        val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
        val body = messages.joinToString(separator = "") { it.messageBody ?: "" }

        if (body.isNotBlank()) {
          sendEvent("onSmsReceived", mapOf("body" to body))
        }
      }
    }

    context.registerReceiver(receiver, IntentFilter(Telephony.Sms.Intents.SMS_RECEIVED_ACTION))
  }

  private fun stopListening() {
    val context = appContext.reactContext
    val activeReceiver = receiver
    if (context != null && activeReceiver != null) {
      try {
        context.unregisterReceiver(activeReceiver)
      } catch (e: IllegalArgumentException) {
        // Already unregistered — safe to ignore.
      }
    }
    receiver = null
  }
}
