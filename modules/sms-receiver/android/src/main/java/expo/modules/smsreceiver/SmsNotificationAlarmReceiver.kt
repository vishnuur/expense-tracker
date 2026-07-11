package expo.modules.smsreceiver

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

const val EXTRA_AMOUNT = "amount"
const val EXTRA_TITLE = "title"

// Fired by the AlarmManager alarm SmsPaymentReceiver schedules for
// NOTIFICATION_DELAY_MS after a payment SMS is detected. Kept separate from
// SmsPaymentReceiver because that receiver's manifest entry requires the
// caller to hold android.permission.BROADCAST_SMS, which our own app
// doesn't have — an explicit self-broadcast to it would be dropped.
class SmsNotificationAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val amount = intent.getDoubleExtra(EXTRA_AMOUNT, -1.0)
    val title = intent.getStringExtra(EXTRA_TITLE) ?: return
    if (amount < 0) return
    ExpenseNotifier.show(context, ParsedExpense(amount, title))
  }
}
