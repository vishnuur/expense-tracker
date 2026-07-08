import { onAuthStateChanged, User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "../firebaseConfig";
import { registerForPushNotificationsAsync } from "../utils/pushNotifications";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  // Tracks whether the push-notification permission request (which also
  // covers Android 13+'s POST_NOTIFICATIONS) has settled. Android only
  // allows one requestPermissions() call in flight per Activity at a time,
  // so useSmsExpenseDetector waits for this before requesting SMS
  // permissions — otherwise the two requests race and one gets silently
  // dropped (see useSmsExpenseDetector.ts).
  const [pushPermissionSettled, setPushPermissionSettled] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);

      if (u) {
        registerForPushNotificationsAsync()
          .catch(() => {})
          .finally(() => setPushPermissionSettled(true));
      } else {
        setPushPermissionSettled(false);
      }
    });

    return unsub;
  }, []);

  return { user, loading, pushPermissionSettled };
}
