package expo.modules.smsreceiver

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

private const val PREFS_NAME = "sms_notifications"
private const val KEY_NOTIFICATIONS = "notifications"
private const val KEY_HAS_UNSEEN = "has_unseen"

// Persists the history of SMS-detected-expense notifications so the JS side
// (the notification bell + its listing page) can show them even though the
// notification itself is shown by native code that may run while the app
// process is fully killed (see SmsPaymentReceiver/ExpenseNotifier). Backed by
// SharedPreferences rather than AsyncStorage since this needs to be written
// from plain Kotlin with no JS/React runtime guaranteed to exist.
object NotificationStore {
  fun add(context: Context, expense: ParsedExpense): String {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val list = readAll(prefs)

    val id = System.currentTimeMillis().toString()
    val entry = JSONObject().apply {
      put("id", id)
      put("title", expense.title)
      put("amount", expense.amount)
      put("timestamp", System.currentTimeMillis())
      put("clicked", false)
      put("groupId", JSONObject.NULL)
      put("expenseAdded", false)
    }
    list.put(entry)

    prefs.edit()
      .putString(KEY_NOTIFICATIONS, list.toString())
      .putBoolean(KEY_HAS_UNSEEN, true)
      .apply()

    return id
  }

  fun getAll(context: Context): JSONArray {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    return readAll(prefs)
  }

  fun hasUnseen(context: Context): Boolean {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    return prefs.getBoolean(KEY_HAS_UNSEEN, false)
  }

  fun markAllSeen(context: Context) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    prefs.edit().putBoolean(KEY_HAS_UNSEEN, false).apply()
  }

  fun markClicked(context: Context, id: String) {
    updateEntry(context, id) { it.put("clicked", true) }
  }

  fun markExpenseAdded(context: Context, id: String, groupId: String) {
    updateEntry(context, id) {
      it.put("expenseAdded", true)
      it.put("groupId", groupId)
      it.put("clicked", true)
    }
  }

  private fun updateEntry(context: Context, id: String, mutate: (JSONObject) -> Unit) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val list = readAll(prefs)

    for (i in 0 until list.length()) {
      val entry = list.getJSONObject(i)
      if (entry.optString("id") == id) {
        mutate(entry)
        break
      }
    }

    prefs.edit().putString(KEY_NOTIFICATIONS, list.toString()).apply()
  }

  private fun readAll(prefs: android.content.SharedPreferences): JSONArray {
    val raw = prefs.getString(KEY_NOTIFICATIONS, null) ?: return JSONArray()
    return try {
      JSONArray(raw)
    } catch (e: Exception) {
      JSONArray()
    }
  }
}
