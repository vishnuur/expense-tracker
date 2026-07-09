import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import { auth, db } from "../firebaseConfig";

// Realtime list of every group the current user is a member of. Shared by
// Home, the Groups tab, the Analytics tab, and the Add Expense group
// dropdown — all of which previously ran their own copy of this listener.
export function useGroups() {
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, "groups"),
      where("memberIds", "array-contains", uid)
    );

    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      // Once a member has personally confirmed a pending deletion (see
      // utils/groupDeletion.ts), the group disappears from their app even
      // though the doc may still exist for other members who haven't
      // decided yet.
      setGroups(
        data.filter(
          (g: any) => !g.pendingDeletion?.confirmedBy?.includes(uid)
        )
      );
      setLoading(false);
    });

    return () => unsub();
  }, []);

  return { groups, loading };
}
