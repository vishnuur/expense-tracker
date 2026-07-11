import { collection, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "../../firebaseConfig";

/**
 * Load groups for logged-in user
 * Firestore = source of truth
 * AsyncStorage = offline cache only
 */
export const loadGroups = async (): Promise<any[]> => {
  const user = auth.currentUser;
  if (!user) return [];

  const q = query(
    collection(db, "groups"),
    where("memberIds", "array-contains", user.uid)
  );

  const snap = await getDocs(q);

  return snap.docs.map((d) => ({
    id: d.id,
    ...d.data(),
  }));
};
