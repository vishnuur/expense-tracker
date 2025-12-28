import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../firebaseConfig";

const STORAGE_KEY = "groups";
const FIRESTORE_COLLECTION = "userData";
const FIRESTORE_DOC_ID = "localUser"; // single-user app (for now)

/**
 * Load groups
 * Priority:
 * 1. Firestore
 * 2. AsyncStorage (then migrate)
 */
export const loadGroups = async () => {
  try {
    const ref = doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);
    const snapshot = await getDoc(ref);

    // 1️⃣ Firestore exists → source of truth
    if (snapshot.exists()) {
      return snapshot.data().groups || [];
    }

    // 2️⃣ Fallback to AsyncStorage
    const localData = await AsyncStorage.getItem(STORAGE_KEY);
    if (!localData) return [];

    const groups = JSON.parse(localData);

    // 3️⃣ One-time migration
    await setDoc(
      ref,
      {
        groups,
        meta: {
          migratedFromLocal: true,
          migratedAt: new Date().toISOString(),
        },
      },
      { merge: true }
    );

    return groups;
  } catch (error) {
    console.log("Error loading groups", error);
    return [];
  }
};

/**
 * Save groups
 * Always save to Firestore
 * Optionally keep AsyncStorage as backup
 */
export const saveGroups = async (groups: any[]) => {
  try {
    console.log("🔥 Writing to Firestore", groups.length);

    const ref = doc(db, FIRESTORE_COLLECTION, FIRESTORE_DOC_ID);
    console.log("✅ Firestore write SUCCESS");

    await setDoc(ref, { groups }, { merge: true });

    // Optional local backup
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
  } catch (error) {
    console.log("Error saving groups", error);
  }
};
