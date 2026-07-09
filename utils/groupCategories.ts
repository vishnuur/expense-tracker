import { doc, runTransaction } from "firebase/firestore";
import { categories as DEFAULT_CATEGORIES } from "../constants/categories";
import { db } from "../firebaseConfig";

// Shared read-modify-write for a group's `categories` array, used by both
// the category Settings screen (add/edit/delete) and the Add Expense
// modal's "remember this title" checkbox. Runs as a transaction so two
// concurrent edits (e.g. one screen editing a category while another
// remembers a keyword) can't clobber each other. Seeds from the same
// DEFAULT_CATEGORIES fallback used everywhere else when the group hasn't
// customized its categories yet.
export async function mutateGroupCategories(
  groupId: string,
  mutate: (current: any[]) => any[]
) {
  await runTransaction(db, async (tx) => {
    const ref = doc(db, "groups", groupId);
    const snap = await tx.get(ref);
    const data: any = snap.data() || {};
    const current = data.categories || DEFAULT_CATEGORIES;
    tx.update(ref, { categories: mutate(current) });
  });
}

// Adds a keyword to one category's auto-suggest list (deduped,
// case-insensitive) — used when the user checks "remember this title" on
// a new expense.
export async function addCategoryKeyword(
  groupId: string,
  categoryId: string,
  rawKeyword: string
) {
  const keyword = rawKeyword.trim().toLowerCase();
  if (!keyword) return;

  await mutateGroupCategories(groupId, (categories) =>
    categories.map((c) => {
      if (c.id !== categoryId) return c;
      const existing = (c.keywords || []).map((k: string) => k.toLowerCase());
      if (existing.includes(keyword)) return c;
      return { ...c, keywords: [...(c.keywords || []), keyword] };
    })
  );
}
