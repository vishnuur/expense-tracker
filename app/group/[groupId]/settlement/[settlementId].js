import CoinDropLoader from "@/components/CoinDropLoader";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { loadGroups } from "@/hooks/storage/groupStorage";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, runTransaction } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { db } from "../../../../firebaseConfig";

const AVATAR_COLORS = [
  { bg: "#DDEBFF", color: "#1779ff" },
  { bg: "#DFF5E3", color: "#2e7d32" },
  { bg: "#F3E8FF", color: "#8e44ad" },
  { bg: "#FDEDE3", color: "#e67e22" },
  { bg: "#FCE4EC", color: "#d81b60" },
];

export default function SettlementDetails() {
  const { groupId, settlementId } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();
  const [group, setGroup] = useState(null);
  const [settlement, setSettlement] = useState(null);

  useEffect(() => {
    const loadSettlement = async () => {
      try {
        const groups = await loadGroups();
        const g = groups.find((gr) => gr.id === groupId);
        if (!g) return;

        const s = g.settlements?.find((s) => s.id === settlementId);
        setGroup(g);
        setSettlement(s ?? null);
      } catch (error) {
        console.log("Error loading settlement", error);
      }
    };

    loadSettlement();
  }, [groupId, settlementId]);

  const deleteThisSettlement = () => {
    Alert.alert(
      "Delete Settlement",
      `Delete this settlement of ₹${Number(settlement.amount).toFixed(2)}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              // Transaction instead of a full-array overwrite so a
              // concurrent edit/add elsewhere in the group isn't clobbered.
              await runTransaction(db, async (tx) => {
                const ref = doc(db, "groups", group.id);
                const snap = await tx.get(ref);
                const data = snap.data() || {};
                const updated = (data.settlements || []).filter(
                  (s) => s.id !== settlement.id
                );
                tx.update(ref, { settlements: updated });
              });
              router.back();
            } catch (err) {
              console.log("Failed to delete settlement", err);
              Alert.alert(
                "Something went wrong",
                "Couldn't delete the settlement. Please check your connection and try again."
              );
            }
          },
        },
      ]
    );
  };

  const isLoaded = Boolean(settlement && group);

  const avatarColorFor = (name) => {
    const idx = group.members?.findIndex((m) => m.name === name) ?? -1;
    return AVATAR_COLORS[idx >= 0 ? idx % AVATAR_COLORS.length : 0];
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.background }}
      edges={["top", "bottom"]}
    >
      {/* Custom header */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 8,
        }}
      >
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        {isLoaded ? (
          <TouchableOpacity onPress={deleteThisSettlement} style={{ padding: 4 }}>
            <Ionicons name="ellipsis-vertical" size={20} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 28 }} />
        )}
      </View>

      {!isLoaded ? (
        <CoinDropLoader />
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingBottom: 20,
            flexGrow: 1,
          }}
        >
          {/* Icon + heading */}
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              backgroundColor: colors.successBg,
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Ionicons name="swap-horizontal" size={32} color={colors.success} />
          </View>

          <Text style={{ fontSize: 28, fontWeight: "800", color: colors.text }}>
            Settlement
          </Text>
          <Text style={{ color: colors.subtext, fontSize: 14, marginTop: 4, marginBottom: 20 }}>
            {group.title}
          </Text>

          {/* Amount / Date */}
          <View
            style={{
              flexDirection: "row",
              backgroundColor: colors.card,
              borderRadius: 16,
              padding: 16,
              shadowColor: "#000",
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
              marginBottom: 16,
            }}
          >
            <View style={{ flex: 1, alignItems: "center" }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors.successBg,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Text style={{ color: colors.success, fontWeight: "800", fontSize: 16 }}>
                  ₹
                </Text>
              </View>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>Amount</Text>
              <Text style={{ fontWeight: "700", color: colors.text, marginTop: 2 }}>
                ₹{Number(settlement.amount).toFixed(2)}
              </Text>
            </View>

            <View style={{ width: 1, backgroundColor: colors.divider }} />

            <View style={{ flex: 1, alignItems: "center" }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: "#F3E8FF",
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Ionicons name="calendar" size={18} color="#8e44ad" />
              </View>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>Date & Time</Text>
              <Text
                style={{
                  fontWeight: "700",
                  color: colors.text,
                  marginTop: 2,
                  fontSize: 12,
                  textAlign: "center",
                }}
              >
                {new Date(settlement.date).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
                {"\n"}
                {new Date(settlement.date).toLocaleTimeString(undefined, {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </Text>
            </View>
          </View>

          {/* From -> To */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: colors.card,
              borderRadius: 16,
              padding: 20,
              shadowColor: "#000",
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
              marginBottom: 16,
            }}
          >
            <View style={{ alignItems: "center", flex: 1 }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: avatarColorFor(settlement.from).bg,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Text
                  style={{
                    color: avatarColorFor(settlement.from).color,
                    fontWeight: "700",
                    fontSize: 18,
                  }}
                >
                  {settlement.from?.[0]?.toUpperCase()}
                </Text>
              </View>
              <Text style={{ fontWeight: "700", color: colors.text }} numberOfLines={1}>
                {settlement.from}
              </Text>
              <Text style={{ color: colors.subtext, fontSize: 11 }}>Paid</Text>
            </View>

            <Ionicons
              name="arrow-forward"
              size={22}
              color={colors.subtext}
              style={{ marginHorizontal: 8 }}
            />

            <View style={{ alignItems: "center", flex: 1 }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: avatarColorFor(settlement.to).bg,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Text
                  style={{
                    color: avatarColorFor(settlement.to).color,
                    fontWeight: "700",
                    fontSize: 18,
                  }}
                >
                  {settlement.to?.[0]?.toUpperCase()}
                </Text>
              </View>
              <Text style={{ fontWeight: "700", color: colors.text }} numberOfLines={1}>
                {settlement.to}
              </Text>
              <Text style={{ color: colors.subtext, fontSize: 11 }}>Received</Text>
            </View>
          </View>

          {/* Status banner */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.successBg,
              borderRadius: 16,
              padding: 16,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: colors.success,
                justifyContent: "center",
                alignItems: "center",
                marginRight: 12,
              }}
            >
              <Ionicons name="checkmark" size={18} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>
                Settled up
              </Text>
              <Text style={{ color: colors.subtext, fontSize: 13, marginTop: 2 }}>
                {settlement.from} settled ₹{Number(settlement.amount).toFixed(2)} with{" "}
                {settlement.to}.
              </Text>
            </View>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// HIDE THIS SCREEN FROM TABS
export const options = {
  tabBarButton: () => null,
};
