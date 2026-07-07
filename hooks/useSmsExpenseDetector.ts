import { useEffect } from "react";
import { Platform } from "react-native";
import {
  ensureExpenseDetectionChannel,
  showExpenseDetectedNotification,
} from "../sms/NotificationService";
import { requestSmsPermissions, startSmsListener } from "../sms/SmsReceiver";

// Android-only: while `enabled`, listens for incoming payment SMS and shows
// a local notification when one is detected. Tapping that notification is
// handled separately in app/_layout.tsx (routes into the existing Add
// Expense flow — see sms/ExpenseNavigation.ts).
//
// Notification permission (Android 13+) is intentionally NOT requested here
// — hooks/useAuth.ts's push registration already asks for it on the same
// login trigger, and calling expo-notifications' permission request from
// two places at once causes the second call's promise to hang indefinitely
// (its native module only tracks one outstanding request at a time).
export function useSmsExpenseDetector(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS !== "android") return;

    let stopListening: (() => void) | null = null;
    let cancelled = false;

    const setup = async () => {
      await ensureExpenseDetectionChannel();

      const hasSmsPermission = await requestSmsPermissions();
      if (!hasSmsPermission || cancelled) return;

      stopListening = startSmsListener((expense) => {
        showExpenseDetectedNotification(expense);
      });
    };

    setup().catch((err) => console.log("[sms] setup failed:", err));

    return () => {
      cancelled = true;
      stopListening?.();
    };
  }, [enabled]);
}
