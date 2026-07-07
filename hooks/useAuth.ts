import { onAuthStateChanged, User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "../firebaseConfig";
import { registerForPushNotificationsAsync } from "../utils/pushNotifications";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);

      if (u) {
        registerForPushNotificationsAsync().catch(() => {});
      }
    });

    return unsub;
  }, []);

  return { user, loading };
}
