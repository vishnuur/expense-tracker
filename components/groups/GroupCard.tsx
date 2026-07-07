import { Ionicons } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";
import { auth } from "../../firebaseConfig";
import { calculateRawBalances } from "../../utils/balances";

export default function GroupCard({ item, width, onPress, onDelete }: any) {
  const currentUid = auth.currentUser?.uid;
  const me = item.members?.find((m: any) => m.uid === currentUid);
  const myName = me?.name;

  const balances = calculateRawBalances(item) as Record<string, number>;
  const myBalance = myName ? balances[myName] || 0 : 0;
  const otherMembers = (item.members || []).filter(
    (m: any) => m.uid !== currentUid
  );

  let summaryText = "All settled up";
  let summaryColor = "#8e8e93";
  let amountText: string | null = null;

  if (Math.abs(myBalance) > 0.005) {
    if (otherMembers.length === 1) {
      summaryText =
        myBalance > 0
          ? `${otherMembers[0].name} owes you`
          : `You owe ${otherMembers[0].name}`;
    } else {
      summaryText = myBalance > 0 ? "You are owed" : "You owe overall";
    }
    summaryColor = myBalance > 0 ? "#2e7d32" : "#e53935";
    amountText = `₹${Math.abs(myBalance).toFixed(2)}`;
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={onDelete}
      activeOpacity={0.8}
      style={{
        width,
        backgroundColor: "#fff",
        borderRadius: 20,
        padding: 20,
        flexDirection: "row",
        alignItems: "center",
        shadowColor: "#000",
        shadowOpacity: 0.12,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 6,
      }}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 26,
          backgroundColor: "#E3ECFB",
          justifyContent: "center",
          alignItems: "center",
          marginRight: 16,
        }}
      >
        <Ionicons name="people" size={26} color="#1779ff" />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 18, fontWeight: "700", color: "#222" }}>
          {item.title}
        </Text>
        <Text style={{ fontSize: 13, color: "#8e8e93", marginTop: 2 }}>
          {summaryText}
        </Text>
        {amountText && (
          <Text
            style={{
              fontSize: 26,
              fontWeight: "700",
              color: summaryColor,
              marginTop: 4,
            }}
          >
            {amountText}
          </Text>
        )}
        <Text style={{ fontSize: 12, color: "#999", marginTop: 6 }}>
          {(item.members || []).length} members •{" "}
          {(item.expenses || []).length} expenses
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={20} color="#c7c7cc" />
    </TouchableOpacity>
  );
}
