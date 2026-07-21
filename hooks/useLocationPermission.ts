import * as Location from "expo-location";
import { useEffect, useState } from "react";

// Requests foreground location permission, used to optionally tag new
// expenses with where they were added (see utils/expenseLocation.ts).
// Entirely best-effort — nothing in the app blocks on this, and expenses
// simply aren't tagged if it's denied.
//
// `enabled` must stay gated on every earlier requestPermissions() call in
// the chain (push notifications, then SMS — see app/_layout.tsx) having
// settled: Android only allows one such call in flight per Activity, so
// firing this at the same time as an earlier one causes one of them to be
// silently dropped with no dialog ever shown (see the
// android-permission-race memory).
export function useLocationPermission(enabled: boolean) {
  const [granted, setGranted] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    Location.requestForegroundPermissionsAsync()
      .then(({ status }) => setGranted(status === "granted"))
      .catch((err) => console.log("[location] permission request failed:", err))
      .finally(() => setSettled(true));
  }, [enabled]);

  return { granted, settled };
}
