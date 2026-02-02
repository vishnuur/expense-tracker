import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { useEffect } from "react";
import { auth, db } from "../firebaseConfig";

WebBrowser.maybeCompleteAuthSession();

export default function useGoogleAuth() {
  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId:
      "868487904052-q8pemb135cmertfcq6el5sah38o5u58o.apps.googleusercontent.com", // Replace with new client ID
    webClientId:
      "868487904052-o8c3nh1jjke0p3o5in7h2dulfob8ch5a.apps.googleusercontent.com",
  });

  useEffect(() => {
    const signIn = async () => {
      if (response?.type === "success") {
        const idToken = response.authentication?.idToken;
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
      }
    };

    signIn();
  }, [response]);

  return { promptAsync };
}
