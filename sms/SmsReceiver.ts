import { PermissionsAndroid, Platform } from "react-native";

// Requests the Android permissions needed to observe incoming SMS. Actual
// SMS detection happens in a native, manifest-registered BroadcastReceiver
// (modules/sms-receiver) rather than a JS listener — that's what lets it
// keep working even after the app process has been killed. This function
// still matters: the receiver won't get anything without these permissions
// actually being granted at runtime.
//
// Android-only; iOS has no equivalent API and isn't supported by this
// feature (per the feature scope, iOS is a no-op).
export async function requestSmsPermissions(): Promise<boolean> {
  if (Platform.OS !== "android") return false;

  const granted = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
    PermissionsAndroid.PERMISSIONS.READ_SMS,
  ]);

  return (
    granted[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS] ===
      PermissionsAndroid.RESULTS.GRANTED &&
    granted[PermissionsAndroid.PERMISSIONS.READ_SMS] ===
      PermissionsAndroid.RESULTS.GRANTED
  );
}
