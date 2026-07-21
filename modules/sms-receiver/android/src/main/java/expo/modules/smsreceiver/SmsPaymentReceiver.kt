package expo.modules.smsreceiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

// Manifest-registered (static) receiver, so this fires even when the app
// process isn't running — see AndroidManifest.xml in this module. Detection
// happens natively here (no JS involved) since the JS/React runtime isn't
// guaranteed to exist at this point. The notification is shown immediately
// (see ExpenseNotifier) rather than delayed — a delay here would make the
// location captured when the user later taps "Add Expense" drift from where
// the payment actually happened. The notification itself deep-links back
// into the app via its own URI scheme; app/_layout.tsx picks that up and
// resolves the rest (which group, opening the modal) once the app is
// actually running again.
class SmsPaymentReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

    val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
    val body = messages.joinToString(separator = "") { it.messageBody ?: "" }
    if (body.isBlank()) return

    val expense = SmsParser.parse(body) ?: return
    ExpenseNotifier.show(context, expense)
  }
}
