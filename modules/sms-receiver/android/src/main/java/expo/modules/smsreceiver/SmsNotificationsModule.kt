package expo.modules.smsreceiver

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray

// JS-facing bridge for NotificationStore — lets the home screen's
// notification bell + listing page read/update the history of SMS-detected
// expense notifications that ExpenseNotifier/NotificationStore persist
// natively (see those files for why this can't just live in JS/AsyncStorage).
class SmsNotificationsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SmsNotifications")

    AsyncFunction("getNotifications") {
      val list = NotificationStore.getAll(appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, Any?>>())
      jsonArrayToList(list)
    }

    AsyncFunction("hasUnseen") {
      val context = appContext.reactContext ?: return@AsyncFunction false
      NotificationStore.hasUnseen(context)
    }

    AsyncFunction("markAllSeen") {
      appContext.reactContext?.let { NotificationStore.markAllSeen(it) }
    }

    AsyncFunction("markClicked") { id: String ->
      appContext.reactContext?.let { NotificationStore.markClicked(it, id) }
    }

    AsyncFunction("markExpenseAdded") { id: String, groupId: String ->
      appContext.reactContext?.let { NotificationStore.markExpenseAdded(it, id, groupId) }
    }
  }

  private fun jsonArrayToList(array: JSONArray): List<Map<String, Any?>> {
    val result = mutableListOf<Map<String, Any?>>()
    for (i in 0 until array.length()) {
      val obj = array.getJSONObject(i)
      result.add(
        mapOf(
          "id" to obj.optString("id"),
          "title" to obj.optString("title"),
          "amount" to obj.optDouble("amount"),
          "timestamp" to obj.optLong("timestamp"),
          "clicked" to obj.optBoolean("clicked"),
          "groupId" to if (obj.isNull("groupId")) null else obj.optString("groupId"),
          "expenseAdded" to obj.optBoolean("expenseAdded")
        )
      )
    }
    return result
  }
}
