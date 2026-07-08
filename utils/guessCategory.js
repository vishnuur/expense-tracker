// Maps expense-title keywords to a category id, so the Add Expense modal
// can pre-select a sensible category (still fully editable by the user).
// Extend this list to teach it more merchant names — no other code needs
// to change.
const CATEGORY_KEYWORDS = [
  { categoryId: "5", keywords: ["swiggy", "zomato"] }, // Ordering In
  { categoryId: "2", keywords: ["market", "mart", "zepto", "instamart", "blinkit"] }, // Grocery
  { categoryId: "4", keywords: ["hotel", "resto", "restaurant"] }, // Outing
  { categoryId: "6", keywords: ["amazon", "flipkart"] }, // Home expense
];

export function guessCategoryFromTitle(title) {
  if (!title) return null;
  const lower = title.toLowerCase();

  for (const { categoryId, keywords } of CATEGORY_KEYWORDS) {
    if (keywords.some((keyword) => lower.includes(keyword))) {
      return categoryId;
    }
  }

  return null;
}
