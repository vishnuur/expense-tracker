import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { db } from "../firebaseConfig";

export async function searchUsers(searchText: string) {
  const q = searchText.toLowerCase();

  const usersRef = collection(db, "userDirectory");

  const snap = await getDocs(
    query(usersRef, where("searchKeywords", "array-contains", q), limit(10))
  );

  return snap.docs.map((d) => ({
    uid: d.id,
    ...d.data(),
  }));
}
