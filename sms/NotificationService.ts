import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const CHANNEL_ID = "expense-detection";

// Notification channels are immutable once created on a device, so this
// only needs to run once per app install — safe to call on every startup.
// The native receiver (modules/sms-receiver) also creates this channel
// defensively before its first notification, in case an SMS arrives before
// the app has ever been opened.
export async function ensureExpenseDetectionChannel(): Promise<void> {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Detected Expenses",
    importance: Notifications.AndroidImportance.HIGH,
  });
}
