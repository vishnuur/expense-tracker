import CoinDropLoader from "@/components/CoinDropLoader";
import ConfirmModal from "@/components/ConfirmModal";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { removeMember } from "@/utils/groupMembership";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../../../firebaseConfig";

const AVATAR_COLORS = [
  { bg: "#DDEBFF", color: "#1779ff" },
  { bg: "#DFF5E3", color: "#2e7d32" },
  { bg: "#F3E8FF", color: "#8e44ad" },
  { bg: "#FDEDE3", color: "#e67e22" },
  { bg: "#FCE4EC", color: "#d81b60" },
];

// Duplicated from app/group/[groupId]/index.js rather than shared — this
// screen only needs "each member's net balance", not the rest of that
// screen's state, and the two files already don't share a balances module
// (see utils/balances.js, which is a different, unused calculation).
const calculateBalances = (group) => {
  const balances = {};
  if (!group?.expenses) return balances;
  group.members?.forEach((m) => (balances[m.name] = 0));

  group.expenses.forEach((exp) => {
    const { amount, paidBy, split } = exp;
    group.members.forEach((m) => {
      if (m.name !== paidBy) {
        const pct = Number(split?.[m.name]) || 0;
        balances[m.name] -= (amount * pct) / 100;
        balances[paidBy] += (amount * pct) / 100;
      }
    });
  });

  if (group.settlements?.length) {
    group.settlements.forEach((s) => {
      balances[s.from] += parseFloat(s.amount);
      balances[s.to] -= parseFloat(s.amount);
    });
  }

  return balances;
};

export default function MembersScreen() {
  const { groupId } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();

  const [group, setGroup] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [removeConfirm, setRemoveConfirm] = useState(null); // member | null

  useEffect(() => {
    if (!groupId) return;
    const unsub = onSnapshot(doc(db, "groups", groupId), (snap) => {
      if (snap.exists()) {
        setGroup({ id: snap.id, ...snap.data() });
      } else {
        router.replace("/(tabs)");
      }
    });
    return () => unsub();
  }, [groupId, router]);

  if (!group) return <CoinDropLoader />;

  const currentUid = auth.currentUser?.uid;
  const balances = calculateBalances(group);

  const query = searchText.trim().toLowerCase();
  const filteredMembers = group.members.filter((m) =>
    m.name?.toLowerCase().includes(query)
  );
  const creators = filteredMembers.filter((m) => m.role === "owner");
  const otherMembers = filteredMembers.filter((m) => m.role !== "owner");

  const goSettleUp = (member) => {
    router.replace(`/group/${groupId}?settleWith=${encodeURIComponent(member.name)}`);
  };

  const goAddMember = () => {
    router.replace(`/group/${groupId}?openAddMember=1`);
  };

  // Both "Remove" (on someone else) and "Leave the group" (on yourself) are
  // the same underlying operation, so they share one themed confirm modal
  // instead of each popping their own native Alert.
  const handleConfirmedRemove = async () => {
    const member = removeConfirm;
    if (!member) return;
    setRemoveConfirm(null);
    const isSelf = member.uid === currentUid;

    try {
      await removeMember(group, member);
      // Removing yourself is the same operation as leaving — this screen
      // would otherwise keep listening on a group you're no longer part of.
      if (isSelf) router.replace("/(tabs)");
    } catch (err) {
      console.log("Failed to remove member", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't remove the member. Please try again."
      );
    }
  };

  const showMemberActions = (member, amt) => {
    const canSettle = Math.abs(amt) > 0.005;

    if (Platform.OS === "ios") {
      const options = [...(canSettle ? ["Settle Up"] : []), "Remove", "Cancel"];
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          destructiveButtonIndex: options.indexOf("Remove"),
          cancelButtonIndex: options.indexOf("Cancel"),
          title: member.name,
        },
        (index) => {
          const choice = options[index];
          if (choice === "Settle Up") goSettleUp(member);
          else if (choice === "Remove") setRemoveConfirm(member);
        }
      );
    } else {
      const buttons = [
        ...(canSettle ? [{ text: "Settle Up", onPress: () => goSettleUp(member) }] : []),
        { text: "Remove", style: "destructive", onPress: () => setRemoveConfirm(member) },
        { text: "Cancel", style: "cancel" },
      ];
      Alert.alert(member.name, "Choose an action", buttons);
    }
  };

  const renderMemberRow = (member, i) => {
    const isMe = member.uid === currentUid;
    const amt = balances[member.name] || 0;
    const palette = AVATAR_COLORS[i % AVATAR_COLORS.length];

    let badge = null;
    let amountText = "₹0.00";
    let amountColor = colors.subtext;
    let subLabel = "Settled up";

    if (isMe) {
      badge = { text: "You", bg: colors.primaryTint, color: colors.primary };
    } else if (amt > 0.005) {
      badge = { text: "You owe", bg: colors.dangerBg, color: colors.danger };
      amountText = `₹${amt.toFixed(2)}`;
      amountColor = colors.danger;
      subLabel = null;
    } else if (amt < -0.005) {
      badge = { text: "Owes you", bg: colors.successBg, color: colors.success };
      amountText = `₹${(-amt).toFixed(2)}`;
      amountColor = colors.success;
      subLabel = null;
    }

    return (
      <View
        key={member.uid}
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: colors.card,
          borderRadius: 14,
          padding: 14,
          marginBottom: 10,
        }}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: palette.bg,
            justifyContent: "center",
            alignItems: "center",
            marginRight: 12,
          }}
        >
          <Text style={{ color: palette.color, fontWeight: "700" }}>
            {member.name?.[0]?.toUpperCase()}
          </Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>
            {member.name}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 4 }}>
            <Text style={{ color: colors.subtext, fontSize: 12, marginRight: 8 }}>
              @{member.name?.toLowerCase().replace(/\s+/g, "")}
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
                <Text style={{ color: badge.color, fontSize: 12, fontWeight: "600" }}>
                  {badge.text}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={{ alignItems: "flex-end", marginRight: 4 }}>
          <Text style={{ color: amountColor, fontWeight: "700", fontSize: 15 }}>
            {amountText}
          </Text>
          {subLabel && (
            <Text style={{ color: colors.subtext, fontSize: 11 }}>{subLabel}</Text>
          )}
        </View>

        {!isMe && (
          <TouchableOpacity
            onPress={() => showMemberActions(member, amt)}
            style={{ padding: 6 }}
          >
            <Ionicons name="ellipsis-vertical" size={18} color={colors.subtext} />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top"]}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 8,
        }}
      >
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4, marginRight: 8 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 20, fontWeight: "700", color: colors.text }}>Members</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: colors.card,
            borderRadius: 14,
            padding: 14,
            marginBottom: 16,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: colors.successBg,
                justifyContent: "center",
                alignItems: "center",
                marginRight: 10,
              }}
            >
              <Ionicons name="people" size={18} color={colors.success} />
            </View>
            <View>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>Group members</Text>
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}>
                {group.members.length} members
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={goAddMember}
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.primaryTint,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}
          >
            <Ionicons name="person-add-outline" size={15} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 13 }}>
              Add member
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.card,
            borderRadius: 12,
            paddingHorizontal: 12,
            marginBottom: 16,
          }}
        >
          <Ionicons name="search" size={16} color={colors.subtext} />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search members..."
            placeholderTextColor={colors.placeholder}
            style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 8, color: colors.text }}
          />
        </View>

        {creators.length > 0 && (
          <>
            <Text style={{ color: colors.subtext, fontSize: 13, fontWeight: "600", marginBottom: 8 }}>
              Group creator
            </Text>
            {creators.map((m, i) => renderMemberRow(m, i))}
          </>
        )}

        {otherMembers.length > 0 && (
          <>
            <Text style={{ color: colors.subtext, fontSize: 13, fontWeight: "600", marginTop: 8, marginBottom: 8 }}>
              Members
            </Text>
            {otherMembers.map((m, i) => renderMemberRow(m, i + creators.length))}
          </>
        )}

        <TouchableOpacity
          onPress={() =>
            setRemoveConfirm(group.members.find((m) => m.uid === currentUid))
          }
          style={{
            marginTop: 24,
            padding: 16,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.danger,
            alignItems: "center",
            flexDirection: "row",
            justifyContent: "center",
          }}
        >
          <Ionicons name="exit-outline" size={18} color={colors.danger} style={{ marginRight: 8 }} />
          <Text style={{ color: colors.danger, fontWeight: "700", fontSize: 15 }}>
            Leave the group
          </Text>
        </TouchableOpacity>

        <Text style={{ textAlign: "center", color: colors.subtext, fontSize: 12, marginTop: 16 }}>
          Only group members can view and add expenses.
        </Text>
      </ScrollView>
      <ConfirmModal
        visible={!!removeConfirm}
        title={removeConfirm?.uid === currentUid ? "Leave group" : "Remove member"}
        message={
          removeConfirm?.uid === currentUid
            ? `You'll be removed from "${group.title}" and it will no longer appear in your groups. Continue?`
            : `Remove ${removeConfirm?.name} from ${group.title}? They'll lose access to this group.`
        }
        confirmText={removeConfirm?.uid === currentUid ? "Leave" : "Remove"}
        destructive
        onCancel={() => setRemoveConfirm(null)}
        onConfirm={handleConfirmedRemove}
      />
    </SafeAreaView>
  );
}
