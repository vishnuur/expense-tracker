import AnalyticsView from "@/components/analytics/AnalyticsView";
import { useGroups } from "@/hooks/useGroups";
import { useMemo } from "react";
import { categories as DEFAULT_CATEGORIES } from "../../constants/categories";

export default function AnalyticsTab() {
  const { groups } = useGroups();

  // Combine every group's expenses into one flat list, and merge each
  // group's own category list so names/icons resolve correctly regardless
  // of which group an expense came from. Later groups win on id collisions
  // (arbitrary — ids are per-group, collisions are only possible because
  // categories all start from the same default seed list).
  const expenses = useMemo(
    () => groups.flatMap((g) => g.expenses || []),
    [groups]
  );

  const categories = useMemo(() => {
    const map = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]));
    groups.forEach((g) => {
      (g.categories || DEFAULT_CATEGORIES).forEach((c: any) => map.set(c.id, c));
    });
    return Array.from(map.values());
  }, [groups]);

  return (
    <AnalyticsView
      title="Analytics — All Groups"
      expenses={expenses}
      categories={categories}
    />
  );
}
