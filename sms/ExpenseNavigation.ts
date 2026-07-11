import { collection, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";

export type AddExpenseNavigationParams = {
  title: string;
  amount: number;
  notificationId?: string;
};

// Finds the current user's first available group (whatever order Firestore
// returns them in) so a detected expense has somewhere to default to. The
// destination screen's own Group dropdown still lets the user pick a
// different one before saving.
export async function getFirstAvailableGroupId(): Promise<string | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;

  const snap = await getDocs(
    query(collection(db, "groups"), where("memberIds", "array-contains", uid))
  );

  return snap.docs[0]?.id ?? null;
}

// Builds the deep-link path that opens the existing per-group screen with
// its Add Expense modal auto-opened and prefilled. Kept as a single source
// of truth for the query-param shape so the sender (notification tap
// handler) and receiver (group detail screen) can't drift out of sync.
export function buildAddExpenseRoute(
  groupId: string,
  params: AddExpenseNavigationParams
): string {
  const search = new URLSearchParams({
    openAddExpense: "1",
    prefillTitle: params.title,
    prefillAmount: String(params.amount),
    ...(params.notificationId ? { notificationId: params.notificationId } : {}),
  });
  return `/group/${groupId}?${search.toString()}`;
}
