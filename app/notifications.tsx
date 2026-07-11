import ConfirmModal from "@/components/ConfirmModal";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { db } from "@/firebaseConfig";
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
import { useCallback, useState } from "react";
import { Alert, FlatList, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Lists SMS-detected-expense notifications (see modules/sms-receiver) so the
// user can revisit one they dismissed or swiped away without adding the
// expense. Backed by native SharedPreferences, not AsyncStorage — see
// sms/NotificationStore.ts for why.
export default function NotificationsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const [notifications, setNotifications] = useState<SmsNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [duplicateConfirm, setDuplicateConfirm] = useState<{
    item: SmsNotification;
    groupName: string;
  } | null>(null);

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
