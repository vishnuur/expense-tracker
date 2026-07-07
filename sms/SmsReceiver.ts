import { PermissionsAndroid, Platform } from "react-native";
import { SmsReceiverModule } from "../modules/sms-receiver/src";
import { ParsedExpense, parseSms } from "./SmsParser";

// Requests the Android permissions needed to observe incoming SMS.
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

// Starts listening for incoming SMS and invokes `onExpenseDetected` only for
// messages that parse into a payment expense (everything else is ignored
// silently). Returns a cleanup function that stops the native listener.
//
// Note: relies on a context-registered native BroadcastReceiver, so it only
// observes SMS while the app process is alive (foreground or backgrounded) —
// not after the app has been fully killed by the OS.
export function startSmsListener(
  onExpenseDetected: (expense: ParsedExpense, rawBody: string) => void
): () => void {
  if (Platform.OS !== "android") return () => {};

  const subscription = SmsReceiverModule.addListener(
    "onSmsReceived",
    ({ body }: { body: string }) => {
      const parsed = parseSms(body);
      if (parsed) {
        onExpenseDetected(parsed, body);
      }
    }
  );

  SmsReceiverModule.startListening();

  return () => {
    subscription.remove();
    SmsReceiverModule.stopListening();
  };
}
