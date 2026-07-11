import { useAppTheme } from "@/contexts/AppThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { Image, Text, TouchableOpacity, View } from "react-native";

type Feature = {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  title: string;
  description: string;
};

const FEATURES: Feature[] = [
  {
    icon: "people",
    bg: "#2E9B5A",
    title: "Split expenses easily",
    description: "Add members and split expenses in seconds.",
  },
  {
    icon: "pie-chart",
    bg: "#7C5CD6",
    title: "Track balances",
    description: "See who owes whom and settle up easily.",
  },
  {
    icon: "document-text",
    bg: "#C6790A",
    title: "Stay organized",
    description: "All your group expenses in one place.",
  },
];

// Shared "no groups yet" empty state — used by both the Home screen's
// "Your Groups" section and the Groups tab, so the two never drift apart.
export default function EmptyGroupsState({
  onCreatePress,
}: {
  onCreatePress: () => void;
}) {
  const { colors } = useAppTheme();

  return (
    <View style={{ alignItems: "center", paddingTop: 12, paddingBottom: 24 }}>
      <Image
        source={require("../../assets/images/empty-groups.png")}
        style={{ width: 200, height: 200 }}
        resizeMode="contain"
      />

      <Text
        style={{
          fontSize: 22,
          fontWeight: "800",
          color: colors.text,
          marginTop: 8,
        }}
      >
        No groups yet
      </Text>
      <Text
        style={{
          fontSize: 14,
          color: colors.subtext,
          textAlign: "center",
          lineHeight: 20,
          marginTop: 10,
          paddingHorizontal: 20,
        }}
      >
        Create your first group to start tracking shared expenses with
        friends, roommates, or family.
      </Text>

      <TouchableOpacity
        onPress={onCreatePress}
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: colors.primary,
          borderRadius: 999,
          paddingVertical: 14,
          paddingHorizontal: 28,
          marginTop: 22,
        }}
      >
        <Ionicons name="add" size={18} color="#fff" style={{ marginRight: 8 }} />
        <Text style={{ color: "#fff", fontWeight: "700", fontSize: 15 }}>
          Create Group
        </Text>
      </TouchableOpacity>

      <View
        style={{
          width: "100%",
          backgroundColor: colors.card,
          borderRadius: 18,
          marginTop: 28,
          paddingHorizontal: 18,
        }}
      >
        {FEATURES.map((f, i) => (
          <View
            key={f.title}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 16,
              borderTopWidth: i === 0 ? 0 : 1,
              borderTopColor: colors.divider,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: f.bg,
                justifyContent: "center",
                alignItems: "center",
                marginRight: 14,
              }}
            >
              <Ionicons name={f.icon} size={20} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>
                {f.title}
              </Text>
              <Text style={{ color: colors.subtext, fontSize: 13, marginTop: 2 }}>
                {f.description}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
