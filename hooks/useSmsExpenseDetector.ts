import { useEffect } from "react";
import { Platform } from "react-native";
import { ensureExpenseDetectionChannel } from "../sms/NotificationService";
import { requestSmsPermissions } from "../sms/SmsReceiver";

// Android-only: while `enabled`, makes sure the "expense-detection"
// notification channel exists and that SMS permissions are granted.
//
// Actual SMS detection happens natively in a manifest-registered
// BroadcastReceiver (modules/sms-receiver) rather than a JS listener here —
// that's the only way it keeps working after the app process is killed.
// Tapping the resulting notification deep-links to app/sms-expense.tsx,
// which resolves the rest (which group, opening the Add Expense modal).
//
// Notification permission (Android 13+) is intentionally NOT requested here
// — hooks/useAuth.ts's push registration already asks for it. `enabled`
// must stay gated on that request having settled (see the caller in
// app/_layout.tsx): Android only allows one requestPermissions() call in
// flight per Activity, so firing the SMS permission request at the same
// time as the notification permission request causes one of them to be
// silently dropped/denied with no dialog ever shown.
export function useSmsExpenseDetector(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS !== "android") return;

    ensureExpenseDetectionChannel()
      .then(() => requestSmsPermissions())
      .catch((err) => console.log("[sms] setup failed:", err));
  }, [enabled]);
}
