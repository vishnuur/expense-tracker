// Suggests a category id for an expense title by scanning each of the
// group's own categories for a keyword contained in the title (first match
// in list order wins). Keywords are per-category and per-group (see
// utils/groupCategories.ts) rather than a single hardcoded global list, so
// this needs the caller's current category list passed in.
export function guessCategoryFromTitle(title, categories) {
  if (!title || !categories?.length) return null;
  const lower = title.toLowerCase();

  for (const category of categories) {
    if ((category.keywords || []).some((keyword) => lower.includes(keyword.toLowerCase()))) {
      return category.id;
    }
  }

  return null;
}
