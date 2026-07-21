import ConfirmModal from "@/components/ConfirmModal";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { auth, db } from "@/firebaseConfig";
import { useGroups } from "@/hooks/useGroups";
import { buildAddExpenseRoute, getFirstAvailableGroupId } from "@/sms/ExpenseNavigation";
import {
  getNotifications,
  markAllNotificationsSeen,
  markNotificationClicked,
  SmsNotification,
} from "@/sms/NotificationStore";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import { useCallback, useMemo, useState } from "react";
import { Alert, FlatList, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ActivityItem = {
  key: string;
  kind: "expense" | "settlement";
  groupId: string;
  id: string;
  title: string;
  amount: number;
  date: string;
};

// Lists SMS-detected-expense notifications (see modules/sms-receiver) so the
// user can revisit one they dismissed or swiped away without adding the
// expense — plus a second "Activity" tab, a derived (not separately
// persisted) feed of expenses/settlements involving the user across every
// group they're in.
export default function NotificationsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"sms" | "activity">("sms");
  const [notifications, setNotifications] = useState<SmsNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [duplicateConfirm, setDuplicateConfirm] = useState<{
    item: SmsNotification;
    groupName: string;
  } | null>(null);
  const { groups } = useGroups();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      getNotifications().then((list) => {
        if (!active) return;
        setNotifications(list);
        setLoading(false);
      });
      // Viewing this list is what clears the bell's red dot — not merely
      // tapping the bell to open it.
      markAllNotificationsSeen();
      return () => {
        active = false;
      };
    }, [])
  );

  // Expenses someone else added and settlements the user was part of,
  // across every group — built entirely from data already loaded by
  // useGroups(), no separate notification records to write/maintain.
  const activityFeed = useMemo<ActivityItem[]>(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];

    const items: ActivityItem[] = [];

    groups.forEach((g: any) => {
      const myName = g.members?.find((m: any) => m.uid === uid)?.name;

      (g.expenses || []).forEach((e: any) => {
        if (e.paidBy === myName) return; // you already know about your own
        items.push({
          key: `expense-${e.id}`,
          kind: "expense",
          groupId: g.id,
          id: e.id,
          title: `${e.paidBy} added ₹${e.amount} for "${e.name}" in ${g.title}`,
          amount: e.amount,
          date: e.date,
        });
      });

      (g.settlements || []).forEach((s: any) => {
        if (s.from !== myName && s.to !== myName) return;
        const title =
          s.from === myName
            ? `You settled ₹${Number(s.amount).toFixed(2)} to ${s.to} in ${g.title}`
            : `${s.from} settled ₹${Number(s.amount).toFixed(2)} with you in ${g.title}`;
        items.push({
          key: `settlement-${s.id}`,
          kind: "settlement",
          groupId: g.id,
          id: s.id,
          title,
          amount: s.amount,
          date: s.date,
        });
      });
    });

    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [groups]);

  const getGroupName = async (groupId: string): Promise<string> => {
    try {
      const snap = await getDoc(doc(db, "groups", groupId));
      return snap.data()?.title || "that group";
    } catch {
      return "that group";
    }
  };

  const goAddExpense = (item: SmsNotification, groupId: string) => {
    router.push(
      buildAddExpenseRoute(groupId, {
        title: item.title,
        amount: item.amount,
        notificationId: item.id,
      }) as any
    );
  };

  const onPressNotification = async (item: SmsNotification) => {
    markNotificationClicked(item.id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, clicked: true } : n))
    );

    if (item.expenseAdded && item.groupId) {
      const groupName = await getGroupName(item.groupId);
      setDuplicateConfirm({ item, groupName });
      return;
    }

    const groupId = item.groupId || (await getFirstAvailableGroupId());
    if (!groupId) {
      Alert.alert(
        "No group found",
        "Create a group first, then come back to add this expense."
      );
      return;
    }
    goAddExpense(item, groupId);
  };

  const onPressActivityItem = (item: ActivityItem) => {
    router.push(
      (item.kind === "expense"
        ? `/group/${item.groupId}/expense/${item.id}`
        : `/group/${item.groupId}/settlement/${item.id}`) as any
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
        <Text style={{ fontSize: 20, fontWeight: "700", color: colors.text }}>
          Notifications
        </Text>
      </View>

      {/* SMS Alerts / Activity tabs */}
      <View
        style={{
          flexDirection: "row",
          backgroundColor: colors.chipBg,
          borderRadius: 12,
          padding: 4,
          marginHorizontal: 16,
          marginBottom: 8,
        }}
      >
        <TouchableOpacity
          onPress={() => setActiveTab("sms")}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: 10,
            borderRadius: 10,
            backgroundColor: activeTab === "sms" ? colors.card : "transparent",
            borderWidth: activeTab === "sms" ? 1 : 0,
            borderColor: colors.primary,
          }}
        >
          <Ionicons
            name="chatbox-outline"
            size={16}
            color={activeTab === "sms" ? colors.primary : colors.subtext}
            style={{ marginRight: 6 }}
          />
          <Text
            style={{
              fontWeight: "700",
              color: activeTab === "sms" ? colors.primary : colors.subtext,
            }}
          >
            SMS Alerts
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab("activity")}
          style={{
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: 10,
            borderRadius: 10,
            marginLeft: 4,
            backgroundColor: activeTab === "activity" ? colors.card : "transparent",
            borderWidth: activeTab === "activity" ? 1 : 0,
            borderColor: colors.primary,
          }}
        >
          <Ionicons
            name="pulse-outline"
            size={16}
            color={activeTab === "activity" ? colors.primary : colors.subtext}
            style={{ marginRight: 6 }}
          />
          <Text
            style={{
              fontWeight: "700",
              color: activeTab === "activity" ? colors.primary : colors.subtext,
            }}
          >
            Activity
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === "sms" ? (
        <>
          {!loading && notifications.length === 0 && (
            <Text style={{ marginTop: 40, textAlign: "center", color: colors.subtext }}>
              No detected expenses yet.
            </Text>
          )}

          <FlatList
            data={notifications}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => onPressNotification(item)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 14,
                  borderRadius: 12,
                  marginBottom: 10,
                  backgroundColor: item.clicked ? colors.card : colors.primaryTint,
                  borderLeftWidth: 4,
                  borderLeftColor: item.clicked ? colors.border : colors.primary,
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: colors.background,
                    justifyContent: "center",
                    alignItems: "center",
                    marginRight: 12,
                  }}
                >
                  <Ionicons
                    name="cash-outline"
                    size={20}
                    color={item.clicked ? colors.subtext : colors.primary}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontWeight: item.clicked ? "500" : "700",
                      color: colors.text,
                      fontSize: 15,
                    }}
                  >
                    ₹{item.amount} • {item.title}
                  </Text>
                  <Text style={{ color: colors.subtext, fontSize: 12, marginTop: 2 }}>
                    {new Date(item.timestamp).toLocaleString()}
                  </Text>
                  {item.expenseAdded && (
                    <Text style={{ color: colors.success, fontSize: 12, marginTop: 2 }}>
                      Already added
                    </Text>
                  )}
                </View>

                <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
              </TouchableOpacity>
            )}
          />
        </>
      ) : (
        <>
          {activityFeed.length === 0 && (
            <Text style={{ marginTop: 40, textAlign: "center", color: colors.subtext }}>
              No activity yet.
            </Text>
          )}

          <FlatList
            data={activityFeed}
            keyExtractor={(item) => item.key}
            contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => onPressActivityItem(item)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 14,
                  borderRadius: 12,
                  marginBottom: 10,
                  backgroundColor: colors.card,
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: colors.background,
                    justifyContent: "center",
                    alignItems: "center",
                    marginRight: 12,
                  }}
                >
                  <Ionicons
                    name={item.kind === "expense" ? "cash-outline" : "swap-horizontal"}
                    size={20}
                    color={colors.primary}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "600", color: colors.text, fontSize: 14 }}>
                    {item.title}
                  </Text>
                  <Text style={{ color: colors.subtext, fontSize: 12, marginTop: 2 }}>
                    {new Date(item.date).toLocaleString()}
                  </Text>
                </View>

                <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
              </TouchableOpacity>
            )}
          />
        </>
      )}

      <ConfirmModal
        visible={!!duplicateConfirm}
        title="Already added"
        message={
          duplicateConfirm
            ? `This payment was already added to the group ${duplicateConfirm.groupName}, do you want to add again?`
            : ""
        }
        confirmText="Add again"
        onCancel={() => setDuplicateConfirm(null)}
        onConfirm={() => {
          if (duplicateConfirm) {
            goAddExpense(duplicateConfirm.item, duplicateConfirm.item.groupId!);
          }
          setDuplicateConfirm(null);
        }}
      />
    </SafeAreaView>
  );
}
