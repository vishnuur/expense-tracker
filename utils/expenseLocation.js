import * as Location from "expo-location";

// A fresh GPS fix commonly takes 5+ seconds (cold start, indoors, emulator
// mock GPS) — comfortably longer than we're willing to hold up the save for.
const FETCH_TIMEOUT_MS = 8000;

// Best-effort location for a newly-added expense. Never throws and never
// prompts (permission is requested once at app start, see
// hooks/useLocationPermission.ts) — returns null if permission isn't
// currently granted, no fix arrives in time, or anything else goes wrong.
//
// Tries the device's cached last-known location first — it's instant and
// plenty accurate for tagging where an expense was added — and only falls
// back to requesting a fresh fix (which can take several seconds) if
// nothing's cached yet.
export async function getBestEffortExpenseLocation() {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== "granted") return null;

    const cached = await Location.getLastKnownPositionAsync();
    const position =
      cached ??
      (await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise((resolve) => setTimeout(() => resolve(null), FETCH_TIMEOUT_MS)),
      ]));

    if (!position) return null;

    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  } catch (err) {
    console.log("[location] failed to get expense location", err);
    return null;
  }
}
