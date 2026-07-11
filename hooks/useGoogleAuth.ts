import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";

GoogleSignin.configure({
  webClientId:
    "868487904052-o8c3nh1jjke0p3o5in7h2dulfob8ch5a.apps.googleusercontent.com",
});

export default function useGoogleAuth() {
  const promptAsync = async () => {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();

    if (response.type !== "success") return;
    const idToken = response.data.idToken;
    if (!idToken) return;

    const credential = GoogleAuthProvider.credential(idToken);
    const result = await signInWithCredential(auth, credential);

    const user = result.user;
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: user.email,
        createdAt: serverTimestamp(),
      });

      await setDoc(doc(db, "userDirectory", user.uid), {
        uid: user.uid,
        email: user.email,
        name: user.displayName || user?.email?.split("@")[0],
      });
    }
  };

  return { promptAsync };
}
