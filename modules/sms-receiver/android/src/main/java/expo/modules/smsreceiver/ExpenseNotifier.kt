package expo.modules.smsreceiver

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

private const val CHANNEL_ID = "expense-detection"
private const val CHANNEL_NAME = "Detected Expenses"
private const val NOTIFICATION_COLOR = 0xFF1779FF.toInt()

// Shared by SmsPaymentReceiver (fires immediately on SMS_RECEIVED, in
// practice used only to schedule the delayed alarm) and
// SmsNotificationAlarmReceiver (fires the actual notification once the
// alarm elapses).
object ExpenseNotifier {
  fun show(context: Context, expense: ParsedExpense) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val granted = ContextCompat.checkSelfPermission(
        context,
        Manifest.permission.POST_NOTIFICATIONS
      ) == PackageManager.PERMISSION_GRANTED
      if (!granted) return
    }

    ensureChannel(context)

    val notificationId = NotificationStore.add(context, expense)

    val uri = Uri.parse("com.vishnu.expensetracker://sms-expense")
      .buildUpon()
      .appendQueryParameter("title", expense.title)
      .appendQueryParameter("amount", formatAmount(expense.amount))
      .appendQueryParameter("notificationId", notificationId)
      .build()

    val tapIntent = Intent(Intent.ACTION_VIEW, uri).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    val requestCode = System.currentTimeMillis().toInt()
    val pendingIntent = PendingIntent.getActivity(
      context,
      requestCode,
      tapIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val iconRes = context.resources.getIdentifier(
      "notification_icon",
      "drawable",
      context.packageName
    ).let { if (it != 0) it else context.applicationInfo.icon }

    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(iconRes)
      .setColor(NOTIFICATION_COLOR)
      .setContentTitle("New expense detected")
      .setContentText("₹${formatAmount(expense.amount)} • ${expense.title}")
      .setAutoCancel(true)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setContentIntent(pendingIntent)
      .build()

    try {
      NotificationManagerCompat.from(context).notify(requestCode, notification)
    } catch (e: SecurityException) {
      // Permission was revoked between the check above and this call —
      // nothing we can do from a BroadcastReceiver (no Activity to prompt).
    }
  }

  private fun formatAmount(amount: Double): String {
    return if (amount == Math.floor(amount)) {
      amount.toLong().toString()
    } else {
      amount.toString()
    }
  }

  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

    val manager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return

    val channel = NotificationChannel(
      CHANNEL_ID,
      CHANNEL_NAME,
      NotificationManager.IMPORTANCE_HIGH
    )
    manager.createNotificationChannel(channel)
  }
}
