import { useAppTheme } from "@/contexts/AppThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";
import { auth } from "../../firebaseConfig";
import { calculateRawBalances } from "../../utils/balances";

export default function GroupCard({
  item,
  width,
  onPress,
  onDelete,
  onUndoDelete,
  onConfirmDelete,
}: any) {
  const { colors } = useAppTheme();
  const currentUid = auth.currentUser?.uid;

  // A group pending deletion is only shown to members who haven't already
  // confirmed it away — the person who deleted it is auto-confirmed (see
  // utils/groupDeletion.ts) and simply stops seeing it, same as everyone
  // else once they act on this banner.
  if (
    item.pendingDeletion &&
    !item.pendingDeletion.confirmedBy?.includes(currentUid)
  ) {
    return (
      <View
        style={{
          width,
          backgroundColor: colors.pendingBg,
          borderRadius: 20,
          padding: 20,
          borderWidth: 1,
          borderColor: colors.pendingBorder,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10 }}>
          <Ionicons name="trash-outline" size={20} color={colors.danger} style={{ marginRight: 8 }} />
          <Text style={{ fontSize: 16, fontWeight: "700", color: colors.danger, flex: 1 }}>
            {item.pendingDeletion.deletedByName} deleted &quot;{item.title}&quot;
          </Text>
        </View>
        <Text style={{ fontSize: 13, color: colors.subtext, marginBottom: 16 }}>
          Undo to keep the group, or delete it for yourself too. Other
          members keep seeing this until everyone decides.
        </Text>
        <View style={{ flexDirection: "row" }}>
          <TouchableOpacity
            onPress={onUndoDelete}
            style={{
              flex: 1,
              paddingVertical: 12,
              borderRadius: 12,
              backgroundColor: colors.primary,
              alignItems: "center",
              marginRight: 8,
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "700" }}>Undo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onConfirmDelete}
            style={{
              flex: 1,
              paddingVertical: 12,
              borderRadius: 12,
              backgroundColor: colors.card,
              alignItems: "center",
              borderWidth: 1,
              borderColor: colors.danger,
            }}
          >
            <Text style={{ color: colors.danger, fontWeight: "700" }}>
              Delete for me
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const me = item.members?.find((m: any) => m.uid === currentUid);
  const myName = me?.name;

  const balances = calculateRawBalances(item) as Record<string, number>;
  const myBalance = myName ? balances[myName] || 0 : 0;
  const otherMembers = (item.members || []).filter(
    (m: any) => m.uid !== currentUid
  );

  let summaryText = "All settled up";
  let summaryColor = colors.subtext;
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
    summaryColor = myBalance > 0 ? colors.success : colors.danger;
    amountText = `₹${Math.abs(myBalance).toFixed(2)}`;
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={onDelete}
      activeOpacity={0.8}
      style={{
        width,
        backgroundColor: colors.card,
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
          backgroundColor: item.icon?.bg || colors.primaryTint,
          justifyContent: "center",
          alignItems: "center",
          marginRight: 16,
        }}
      >
        <Ionicons name={item.icon?.name || "people"} size={26} color={item.icon?.color || colors.primary} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>
          {item.title}
        </Text>
        <Text style={{ fontSize: 13, color: colors.subtext, marginTop: 2 }}>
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
        <Text style={{ fontSize: 12, color: colors.subtext, marginTop: 6 }}>
          {(item.members || []).length} members •{" "}
          {(item.expenses || []).length} expenses
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={20} color={colors.subtext} />
    </TouchableOpacity>
  );
}
