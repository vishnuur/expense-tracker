import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../firebaseConfig";

export const ensureUserProfile = async (user: any) => {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      email: user.email,
      groupIds: [],
      createdAt: serverTimestamp(),
    });

    await setDoc(doc(db, "userDirectory", user.uid), {
      uid: user.uid,
      name: user.displayName || user.email.split("@")[0],
      email: user.email,
    });
  }
};
