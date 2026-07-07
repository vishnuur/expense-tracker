import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, getReactNativePersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDvyz4W5YUgqM-p1gnUo4X0H12ibzssOrQ",
  authDomain: "expense-tracker-ed6b8.firebaseapp.com",
  projectId: "expense-tracker-ed6b8",
  storageBucket: "expense-tracker-ed6b8.firebasestorage.app",
  messagingSenderId: "868487904052",
  appId: "1:868487904052:web:11236750ff7fa33b990361",
  measurementId: "G-D5PM3TZK1M",
};

const appAlreadyInitialized = getApps().length > 0;
const app = appAlreadyInitialized ? getApp() : initializeApp(firebaseConfig);

// initializeAuth throws if called more than once on the same app (e.g. Fast Refresh),
// so fall back to getAuth in that case.
export const auth = appAlreadyInitialized
  ? getAuth(app)
  : initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
export const db = getFirestore(app);
