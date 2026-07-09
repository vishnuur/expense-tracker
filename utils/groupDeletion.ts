import {
  deleteField,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { notifyOtherMembers } from "./notifyMembers";

// Deleting a group is soft: it flags the group as pending deletion and
// notifies the other members instead of destroying data immediately. Any
// member — including whoever deleted it — only stops seeing the group once
// they've personally confirmed via confirmGroupDeletionForMe; the doc is
// only hard-deleted once every member has confirmed, and any member can
// undo the whole thing in the meantime via undoGroupDeletion. This avoids
// one member being able to unilaterally destroy shared expense history.
export async function initiateGroupDeletion(group: any) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const nameSnap = await getDoc(doc(db, "userDirectory", uid));
  const name =
    nameSnap.data()?.name ||
    auth.currentUser?.displayName ||
    auth.currentUser?.email?.split("@")[0] ||
    "Someone";

  await updateDoc(doc(db, "groups", group.id), {
    pendingDeletion: {
      deletedBy: uid,
      deletedByName: name,
      deletedAt: serverTimestamp(),
      confirmedBy: [uid],
    },
  });

  await notifyOtherMembers(
    group.members,
    "Group deleted",
    `${name} deleted "${group.title}". Open the app to undo or confirm.`,
    { type: "group_deleted" }
  );
}

export async function undoGroupDeletion(group: any) {
  await updateDoc(doc(db, "groups", group.id), {
    pendingDeletion: deleteField(),
  });

  const uid = auth.currentUser?.uid;
  const nameSnap = uid ? await getDoc(doc(db, "userDirectory", uid)) : null;
  const name = nameSnap?.data()?.name || "Someone";

  await notifyOtherMembers(
    group.members,
    "Group restored",
    `${name} undid the deletion of "${group.title}".`,
    { type: "group_restored" }
  );
}

// Records that the current user has personally moved on from this group.
// Once every member has confirmed, the doc is hard-deleted for good. Runs
// as a transaction so two members confirming at the same moment can't both
// decide it's safe to hard-delete, or both write a stale confirmedBy list.
export async function confirmGroupDeletionForMe(groupId: string) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const ref = doc(db, "groups", groupId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return; // already hard-deleted by someone else
    const data: any = snap.data();
    if (!data.pendingDeletion) return; // undone concurrently

    const confirmedBy = Array.from(
      new Set([...(data.pendingDeletion.confirmedBy || []), uid])
    );
    const allConfirmed = (data.memberIds || []).every((id: string) =>
      confirmedBy.includes(id)
    );

    if (allConfirmed) {
      tx.delete(ref);
    } else {
      tx.update(ref, { "pendingDeletion.confirmedBy": confirmedBy });
    }
  });
}
