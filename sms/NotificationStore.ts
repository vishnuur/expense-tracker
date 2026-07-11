import { requireNativeModule } from "expo-modules-core";
import { Platform } from "react-native";

export type SmsNotification = {
  id: string;
  title: string;
  amount: number;
  timestamp: number;
  clicked: boolean;
  groupId: string | null;
  expenseAdded: boolean;
};

type SmsNotificationsNativeModule = {
  getNotifications(): Promise<SmsNotification[]>;
  hasUnseen(): Promise<boolean>;
  markAllSeen(): Promise<void>;
  markClicked(id: string): Promise<void>;
  markExpenseAdded(id: string, groupId: string): Promise<void>;
};

// The native module backing this (modules/sms-receiver) is Android-only —
// SMS-based expense detection has no iOS equivalent. Resolved lazily so
// importing this file is safe on iOS/web too.
let cachedModule: SmsNotificationsNativeModule | null | undefined;

function getNativeModule(): SmsNotificationsNativeModule | null {
  if (Platform.OS !== "android") return null;
  if (cachedModule !== undefined) return cachedModule;

  try {
    cachedModule = requireNativeModule<SmsNotificationsNativeModule>("SmsNotifications");
  } catch (e) {
    console.log("[NotificationStore] SmsNotifications native module unavailable", e);
    cachedModule = null;
  }
  return cachedModule;
}

export async function getNotifications(): Promise<SmsNotification[]> {
  const native = getNativeModule();
  if (!native) return [];
  const list = await native.getNotifications();
  return [...list].sort((a, b) => b.timestamp - a.timestamp);
}

export async function hasUnseenNotifications(): Promise<boolean> {
  const native = getNativeModule();
  if (!native) return false;
  return native.hasUnseen();
}

export async function markAllNotificationsSeen(): Promise<void> {
  await getNativeModule()?.markAllSeen();
}

export async function markNotificationClicked(id: string): Promise<void> {
  await getNativeModule()?.markClicked(id);
}

export async function markNotificationExpenseAdded(
  id: string,
  groupId: string
): Promise<void> {
  await getNativeModule()?.markExpenseAdded(id, groupId);
}
