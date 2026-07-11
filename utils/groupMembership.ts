import { arrayRemove, doc, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";

// `arrayRemove` needs the exact stored object to match, so callers must pass
// the member object as it currently exists in `group.members` (not a copy
// built from scratch) — both call sites below do this.
export async function removeMember(group: any, member: any) {
  await updateDoc(doc(db, "groups", group.id), {
    members: arrayRemove(member),
    memberIds: arrayRemove(member.uid),
  });
}

// The current user leaving is just removeMember targeting themselves —
// afterwards every screen that lists "your groups" (they're all driven by
// a live `memberIds array-contains uid` query, see hooks/useGroups.ts) stops
// showing this group automatically, no separate cache to clean up.
export async function leaveGroup(group: any) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const me = group.members?.find((m: any) => m.uid === uid);
  if (!me) return;
  await removeMember(group, me);
}
