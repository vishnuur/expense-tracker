import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { doc, updateDoc } from "firebase/firestore";
import { Platform } from "react-native";
import { auth, db } from "../firebaseConfig";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotificationsAsync() {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
      await Notifications.setNotificationChannelAsync("reminders", {
        name: "Payment Reminders",
        importance: Notifications.AndroidImportance.HIGH,
        sound: "reminder",
      });
    }

    // iOS Simulator has no APNs, so push tokens genuinely can't be issued there.
    // Android emulators with Google Play images support FCM fine, so only
    // block iOS here rather than using Device.isDevice for both platforms.
    if (Platform.OS === "ios" && !Device.isDevice) {
      console.log("[push] skipped: iOS simulator");
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    console.log("[push] permission status:", finalStatus);
    if (finalStatus !== "granted") return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    console.log("[push] projectId:", projectId);

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    console.log("[push] got token:", token);

    const uid = auth.currentUser?.uid;
    if (uid) {
      await updateDoc(doc(db, "userDirectory", uid), { pushToken: token });
      console.log("[push] saved token for uid:", uid);
    }

    return token;
  } catch (err) {
    console.log("[push] registration failed:", err);
    return null;
  }
}

export async function sendPushNotification(token, title, body, data = {}) {
  if (!token) return;

  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Accept-encoding": "gzip, deflate",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: token,
      sound: "reminder.wav",
      channelId: "reminders",
      title,
      body,
      data,
    }),
  });
  const json = await res.json();
  console.log("[push] send response:", JSON.stringify(json));
}
