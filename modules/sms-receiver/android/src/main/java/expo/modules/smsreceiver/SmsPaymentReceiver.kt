package expo.modules.smsreceiver

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.provider.Telephony

private const val NOTIFICATION_DELAY_MS = 30_000L

// Manifest-registered (static) receiver, so this fires even when the app
// process isn't running — see AndroidManifest.xml in this module. Detection
// happens natively here (no JS involved) since the JS/React runtime isn't
// guaranteed to exist at this point. The actual notification is delayed by
// NOTIFICATION_DELAY_MS (so it's noticeable rather than instant) and shown
// by SmsNotificationAlarmReceiver once the AlarmManager alarm fires. The
// notification itself deep-links back into the app via its own URI scheme;
// app/_layout.tsx picks that up and resolves the rest (which group, opening
// the modal) once the app is actually running again.
class SmsPaymentReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return

    val messages = Telephony.Sms.Intents.getMessagesFromIntent(intent)
    val body = messages.joinToString(separator = "") { it.messageBody ?: "" }
    if (body.isBlank()) return

    val expense = SmsParser.parse(body) ?: return
    scheduleNotification(context, expense)
  }

  // Delayed via AlarmManager rather than Handler.postDelayed/goAsync: the
  // process hosting a manifest-registered receiver isn't guaranteed to stay
  // alive for a delay this long, so the delay must survive process death.
  private fun scheduleNotification(context: Context, expense: ParsedExpense) {
    val requestCode = System.currentTimeMillis().toInt()
    val showIntent = Intent(context, SmsNotificationAlarmReceiver::class.java).apply {
      putExtra(EXTRA_AMOUNT, expense.amount)
      putExtra(EXTRA_TITLE, expense.title)
    }
    val pendingIntent = PendingIntent.getBroadcast(
      context,
      requestCode,
      showIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val triggerAt = SystemClock.elapsedRealtime() + NOTIFICATION_DELAY_MS
    alarmManager.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pendingIntent)
  }
}
