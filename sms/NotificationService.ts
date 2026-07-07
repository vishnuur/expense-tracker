import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { ParsedExpense } from "./SmsParser";

const CHANNEL_ID = "expense-detection";

// Notification channels are immutable once created on a device, so this
// only needs to run once per app install — safe to call on every startup.
export async function ensureExpenseDetectionChannel(): Promise<void> {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Detected Expenses",
    importance: Notifications.AndroidImportance.HIGH,
  });
}

// Fires immediately (trigger: null = local, not scheduled for later).
// `data` carries the parsed expense so the notification-tap handler in
// app/_layout.tsx can route straight into the Add Expense flow.
export async function showExpenseDetectedNotification(
  expense: ParsedExpense
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "New expense detected",
      body: `₹${expense.amount} • ${expense.title}`,
      data: {
        type: "sms-expense",
        amount: expense.amount,
        title: expense.title,
      },
      ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
    },
    trigger: null,
  });
}
