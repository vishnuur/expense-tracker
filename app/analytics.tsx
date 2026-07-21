import AnalyticsView from "@/components/analytics/AnalyticsView";
import { loadGroups } from "@/hooks/storage/groupStorage";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { categories as DEFAULT_CATEGORIES } from "../constants/categories";

export default function Analytics() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const router = useRouter();
  const [expenses, setExpenses] = useState<any[]>([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

  useEffect(() => {
    const loadData = async () => {
      if (!groupId) return;

      const groups = await loadGroups();
      const selectedGroup = groups.find((g: any) => g.id === groupId);
      setExpenses(selectedGroup?.expenses || []);
      setCategories(selectedGroup?.categories || DEFAULT_CATEGORIES);
    };

    loadData();
  }, [groupId]);

  return (
    <AnalyticsView
      title="Analytics"
      expenses={expenses}
      categories={categories}
      onBack={() => router.back()}
    />
  );
}
