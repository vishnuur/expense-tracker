import { loadGroups } from "@/hooks/storage/groupStorage";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Image, ScrollView, Text, View } from "react-native";
import { categories } from "../../../../constants/categories";

export default function ExpenseDetails() {
  const { groupId, expenseId } = useLocalSearchParams();
  const [expense, setExpense] = useState(null);

  useEffect(() => {
    const loadExpense = async () => {
      try {
        const groups = await loadGroups();
        const group = groups.find((g) => g.id === groupId);
        if (!group) return;

        const exp = group.expenses?.find((e) => e.id === expenseId);
        setExpense(exp ?? null);
      } catch (error) {
        console.log("Error loading expense", error);
      }
    };

    loadExpense();
  }, [groupId, expenseId]);

  if (!expense)
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: "#888", fontSize: 16 }}>Loading...</Text>
      </View>
    );

  const categoryObj = categories.find((c) => c.id === expense.category) || {
    name: "General",
    icon: null,
    color: "#ccc",
  };

  return (
    <ScrollView
      contentContainerStyle={{
        padding: 20,
        backgroundColor: "#f5f5f5",
        flexGrow: 1,
      }}
    >
      {/* Expense Header */}
      <View
        style={{
          backgroundColor: "#fff",
          borderRadius: 12,
          padding: 16,
          marginBottom: 16,
          shadowColor: "#000",
          shadowOpacity: 0.05,
          shadowRadius: 5,
          elevation: 2,
        }}
      >
        <Text style={{ fontSize: 24, fontWeight: "700", color: "#222" }}>
          {expense.name}
        </Text>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginTop: 12,
          }}
        >
          {categoryObj.icon && (
            <Image
              source={categoryObj.icon}
              style={{ width: 24, height: 24, marginRight: 8 }}
              resizeMode="contain"
            />
          )}
          <Text style={{ fontSize: 16, color: "#555" }}>
            Category: {categoryObj.name}
          </Text>
        </View>

        <Text style={{ marginTop: 8, color: "#555" }}>
          Amount: ₹{expense.amount.toFixed(2)}
        </Text>
        <Text style={{ color: "#555" }}>Paid by: {expense.paidBy}</Text>
        <Text style={{ color: "#555" }}>
          Date: {new Date(expense.date).toLocaleString()}
        </Text>
      </View>

      {/* Split Details */}
      <View
        style={{
          backgroundColor: "#fff",
          borderRadius: 12,
          padding: 16,
          shadowColor: "#000",
          shadowOpacity: 0.05,
          shadowRadius: 5,
          elevation: 2,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "600", marginBottom: 12 }}>
          Split
        </Text>
        {Object.entries(expense.split).map(([member, percent]) => (
          <View
            key={member}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <Text style={{ color: "#555" }}>
              {member} ({percent}%)
            </Text>
            <Text
              style={{
                color: member !== expense.paidBy ? "#ff4d4f" : "#28a745",
              }}
            >
              {member !== expense.paidBy
                ? `owes ₹${((expense.amount * percent) / 100).toFixed(2)}`
                : "paid"}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

// HIDE THIS SCREEN FROM TABS
export const options = {
  tabBarButton: () => null,
};
