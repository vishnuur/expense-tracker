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

const MAX_STACK_AVATARS = 4;

// Compact summary row — tapping it navigates to the full Members page
// (app/group/[groupId]/members.js), which is where remove/settle-up/leave
// live now.
export default function GroupMembers({ members, onPress }) {
  const { colors } = useAppTheme();

  const stackMembers = members.slice(0, MAX_STACK_AVATARS);
  const overflowCount = members.length - stackMembers.length;

  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        marginTop: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: colors.card,
        borderRadius: 16,
        padding: 14,
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
        elevation: 3,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Ionicons name="people-outline" size={18} color={colors.text} style={{ marginRight: 8 }} />
        <Text style={{ fontWeight: "700", color: colors.text, marginRight: 4 }}>
          Members ({members.length})
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.subtext} />
      </View>

      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {stackMembers.map((m, i) => {
          const palette = AVATAR_COLORS[i % AVATAR_COLORS.length];
          return (
            <View
              key={m.uid}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: palette.bg,
                justifyContent: "center",
                alignItems: "center",
                marginLeft: i === 0 ? 0 : -10,
                borderWidth: 2,
                borderColor: colors.card,
              }}
            >
              <Text style={{ color: palette.color, fontWeight: "700", fontSize: 13 }}>
                {m.name?.[0]?.toUpperCase()}
              </Text>
            </View>
          );
        })}
        {overflowCount > 0 && (
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              backgroundColor: colors.chipBg,
              justifyContent: "center",
              alignItems: "center",
              marginLeft: -10,
              borderWidth: 2,
              borderColor: colors.card,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 12 }}>
              +{overflowCount}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}
