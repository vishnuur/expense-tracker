import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { sendPushNotification } from "./pushNotifications";

// Push-notifies every group member except whoever just performed the
// action (looked up by uid, not name, since names aren't guaranteed
// unique). Silently skips members who haven't registered for push yet —
// this is a background nice-to-have, not a user-facing action, so there's
// no fallback share-sheet here.
export const notifyOtherMembers = async (
  members: any[],
  title: string,
  body: string,
  data?: Record<string, any>
) => {
  const actingUid = auth.currentUser?.uid;
  const others = (members || []).filter((m) => m.uid !== actingUid);

  await Promise.all(
    others.map(async (member) => {
      try {
        const token = (
          await getDoc(doc(db, "userDirectory", member.uid))
        ).data()?.pushToken;
        if (token) await sendPushNotification(token, title, body, data);
      } catch (err) {
        console.log("Failed to notify", member.name, err);
      }
    })
  );
};
