import { useAppTheme } from "@/contexts/AppThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";

const AVATAR_COLORS = [
  { bg: "#DDEBFF", color: "#1779ff" },
  { bg: "#DFF5E3", color: "#2e7d32" },
  { bg: "#F3E8FF", color: "#8e44ad" },
  { bg: "#FDEDE3", color: "#e67e22" },
  { bg: "#FCE4EC", color: "#d81b60" },
];

export default function GroupMembers({
  members,
  currentUid,
  balances,
  onAddMember,
}) {
  const { colors } = useAppTheme();

  return (
    <View
      style={{
        marginTop: 12,
        backgroundColor: colors.card,
        borderRadius: 16,
        padding: 14,
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
      }}
    >
      {members.map((m, i) => {
        const isMe = m.uid === currentUid;
        const amt = balances?.[m.name] || 0;
        const palette = AVATAR_COLORS[i % AVATAR_COLORS.length];

        let badge = null;
        if (isMe) {
          badge = { text: "You", bg: colors.primaryTint, color: colors.primary };
        } else if (amt < -0.005) {
          badge = { text: "Owes you", bg: colors.successBg, color: colors.success };
        } else if (amt > 0.005) {
          badge = { text: "You owe", bg: colors.dangerBg, color: colors.danger };
        }

        return (
          <View
            key={m.uid}
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginRight: 16,
              marginBottom: 8,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: palette.bg,
                justifyContent: "center",
                alignItems: "center",
                marginRight: 8,
              }}
            >
              <Text style={{ color: palette.color, fontWeight: "700" }}>
                {m.name?.[0]?.toUpperCase()}
              </Text>
            </View>
            <Text style={{ fontWeight: "600", color: colors.text, marginRight: 6 }}>
              {m.name}
            </Text>
            {badge && (
              <View
                style={{
                  backgroundColor: badge.bg,
                  borderRadius: 10,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                }}
              >
                <Text
                  style={{ color: badge.color, fontSize: 12, fontWeight: "600" }}
                >
                  {badge.text}
                </Text>
              </View>
            )}
          </View>
        );
      })}

      <TouchableOpacity
        onPress={onAddMember}
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: colors.chipBg,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Ionicons name="add" size={20} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );
}
