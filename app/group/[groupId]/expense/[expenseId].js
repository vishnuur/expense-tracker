import CoinDropLoader from "@/components/CoinDropLoader";
import ExpenseLocationMap from "@/components/ExpenseLocationMap";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { loadGroups } from "@/hooks/storage/groupStorage";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Location from "expo-location";
import { doc, getDoc, runTransaction } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  Share,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { categories as DEFAULT_CATEGORIES } from "../../../../constants/categories";
import { auth, db } from "../../../../firebaseConfig";
import { sendPushNotification } from "../../../../utils/pushNotifications";

const AVATAR_COLORS = [
  { bg: "#DDEBFF", color: "#1779ff" },
  { bg: "#DFF5E3", color: "#2e7d32" },
  { bg: "#F3E8FF", color: "#8e44ad" },
  { bg: "#FDEDE3", color: "#e67e22" },
  { bg: "#FCE4EC", color: "#d81b60" },
];

export default function ExpenseDetails() {
  const { groupId, expenseId } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();
  const [group, setGroup] = useState(null);
  const [expense, setExpense] = useState(null);
  // Re-checked here (rather than trusting the one-time app-start prompt in
  // hooks/useLocationPermission.ts) because the user may have revoked
  // location access since this expense was saved — in which case we
  // shouldn't show a map even though expense.location still exists.
  const [locationPermissionGranted, setLocationPermissionGranted] = useState(false);

  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then(({ status }) => setLocationPermissionGranted(status === "granted"))
      .catch(() => setLocationPermissionGranted(false));
  }, []);

  useEffect(() => {
    const loadExpense = async () => {
      try {
        const groups = await loadGroups();
        const g = groups.find((gr) => gr.id === groupId);
        if (!g) return;

        const exp = g.expenses?.find((e) => e.id === expenseId);
        setGroup(g);
        setExpense(exp ?? null);
      } catch (error) {
        console.log("Error loading expense", error);
      }
    };

    loadExpense();
  }, [groupId, expenseId]);

  const deleteThisExpense = () => {
    Alert.alert("Delete Expense", `Delete "${expense.name}"?`, [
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
              const updated = (data.expenses || []).filter(
                (e) => e.id !== expense.id
              );
              tx.update(ref, { expenses: updated });
            });
            router.back();
          } catch (err) {
            console.log("Failed to delete expense", err);
            Alert.alert(
              "Something went wrong",
              "Couldn't delete the expense. Please check your connection and try again."
            );
          }
        },
      },
    ]);
  };

  const remindPerson = async (name, amount) => {
    const memberUid = group.members?.find((m) => m.name === name)?.uid;

    try {
      const token = memberUid
        ? (await getDoc(doc(db, "userDirectory", memberUid))).data()?.pushToken
        : null;

      if (token) {
        await sendPushNotification(
          token,
          "Payment Reminder",
          `You owe ₹${amount.toFixed(2)} for "${expense.name}"`,
          { type: "reminder", groupId: group.id, expenseId: expense.id }
        );
        Alert.alert("Reminder sent", `${name} has been notified.`);
        return;
      }
    } catch (err) {
      console.log("Failed to send push reminder", err);
    }

    // fallback: person hasn't registered for push yet (or the send failed)
    try {
      await Share.share({
        message: `Hey ${name}, just a reminder — you owe ₹${amount.toFixed(
          2
        )} for "${expense.name}" 🙂`,
      });
    } catch {
      // user cancelled share sheet, nothing to do
    }
  };

  const isLoaded = Boolean(expense && group);

  const categoryObj = isLoaded
    ? (group.categories || DEFAULT_CATEGORIES).find(
        (c) => c.id === expense.category
      ) || {
        name: "General",
        icon: "albums",
        bg: "#EEF0F4",
        color: "#6b7280",
      }
    : null;

  const currentUserName = isLoaded
    ? group.members?.find((m) => m.uid === auth.currentUser?.uid)?.name
    : null;

  const avatarColorFor = (name) => {
    const idx = group.members?.findIndex((m) => m.name === name) ?? -1;
    return AVATAR_COLORS[idx >= 0 ? idx % AVATAR_COLORS.length : 0];
  };

  const isPayer = isLoaded && expense.paidBy === currentUserName;
  const mySplitShare =
    isLoaded && currentUserName ? Number(expense.split?.[currentUserName]) || 0 : 0;
  const inSplit = isLoaded && !isPayer && mySplitShare > 0;

  const participants = isLoaded
    ? Object.entries(expense.split || {}).filter(([, percent]) => percent > 0)
    : [];

  const owedToMe = isPayer
    ? participants
        .filter(([member]) => member !== currentUserName)
        .map(([member, percent]) => ({
          member,
          amount: (expense.amount * percent) / 100,
        }))
    : [];

  const iOwe = inSplit
    ? {
        member: expense.paidBy,
        amount: (expense.amount * mySplitShare) / 100,
      }
    : null;

  const bannerType = isPayer ? "paid" : inSplit ? "owe" : "neutral";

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
          <TouchableOpacity onPress={deleteThisExpense} style={{ padding: 4 }}>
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
          {/* Title + category icon */}
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              backgroundColor: categoryObj.bg,
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Ionicons
              name={categoryObj.icon}
              size={32}
              color={categoryObj.color}
            />
          </View>

          <Text style={{ fontSize: 28, fontWeight: "800", color: colors.text }}>
            {expense.name}
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-start",
              backgroundColor: categoryObj.bg,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 6,
              marginTop: 10,
              marginBottom: 20,
            }}
          >
            <Ionicons
              name={categoryObj.icon}
              size={14}
              color={categoryObj.color}
              style={{ marginRight: 6 }}
            />
            <Text
              style={{ color: categoryObj.color, fontWeight: "600", fontSize: 13 }}
            >
              {categoryObj.name}
            </Text>
          </View>

          {/* Manual vs. SMS-detected origin. Expenses saved before this
              field existed have no `source` — treated as manual, which is
              accurate for all of them anyway. */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-start",
              marginTop: -12,
              marginBottom: 20,
            }}
          >
            <Ionicons
              name={expense.source === "sms" ? "chatbubble-ellipses-outline" : "create-outline"}
              size={13}
              color={colors.subtext}
              style={{ marginRight: 5 }}
            />
            <Text style={{ color: colors.subtext, fontSize: 12 }}>
              {expense.source === "sms" ? "Added from message" : "Added manually"}
            </Text>
          </View>

          {/* Amount / Paid by / Date */}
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
                <Text
                  style={{ color: colors.success, fontWeight: "800", fontSize: 16 }}
                >
                  ₹
                </Text>
              </View>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>Amount</Text>
              <Text style={{ fontWeight: "700", color: colors.text, marginTop: 2 }}>
                ₹{expense.amount.toFixed(2)}
              </Text>
            </View>

            <View style={{ width: 1, backgroundColor: colors.divider }} />

            <View style={{ flex: 1, alignItems: "center" }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors.primaryTint,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <Ionicons name="person" size={18} color={colors.primary} />
              </View>
              <Text style={{ color: colors.subtext, fontSize: 12 }}>Paid by</Text>
              <Text
                style={{ fontWeight: "700", color: colors.text, marginTop: 2 }}
                numberOfLines={1}
              >
                {expense.paidBy}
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
                {new Date(expense.date).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
                {"\n"}
                {new Date(expense.date).toLocaleTimeString(undefined, {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </Text>
            </View>
          </View>

          {/* Location — only if this expense actually has one and location
              access is still granted (see the effect above); no placeholder
              or empty state otherwise, this is purely optional. */}
          {expense.location && locationPermissionGranted && (
            <ExpenseLocationMap
              latitude={expense.location.latitude}
              longitude={expense.location.longitude}
            />
          )}

          {/* Status banner */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor:
                bannerType === "paid"
                  ? colors.successBg
                  : bannerType === "owe"
                  ? colors.dangerBg
                  : colors.chipBg,
              borderRadius: 16,
              padding: 16,
              marginBottom: 20,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor:
                  bannerType === "paid"
                    ? colors.success
                    : bannerType === "owe"
                    ? colors.danger
                    : colors.subtext,
                justifyContent: "center",
                alignItems: "center",
                marginRight: 12,
              }}
            >
              <Ionicons
                name={
                  bannerType === "paid"
                    ? "checkmark"
                    : bannerType === "owe"
                    ? "alert"
                    : "information"
                }
                size={18}
                color="#fff"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: "700", color: colors.text, fontSize: 15 }}>
                {bannerType === "paid"
                  ? "You paid"
                  : bannerType === "owe"
                  ? "You owe"
                  : `Paid by ${expense.paidBy}`}
              </Text>
              <Text style={{ color: colors.subtext, fontSize: 13, marginTop: 2 }}>
                {bannerType === "paid"
                  ? "This expense was paid by you."
                  : bannerType === "owe"
                  ? `This expense was paid by ${expense.paidBy}.`
                  : "You're not part of this split."}
              </Text>
            </View>
          </View>

          {/* Split Details */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>
              Split Details
            </Text>
            <View
              style={{
                backgroundColor: colors.primaryTint,
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 13 }}>
                {participants.length} people
              </Text>
            </View>
          </View>

          <View
            style={{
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
            {participants.map(([member, percent], idx) => {
              const palette = avatarColorFor(member);
              const paid = member === expense.paidBy;

              return (
                <View
                  key={member}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: idx < participants.length - 1 ? 14 : 0,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: palette.bg,
                        justifyContent: "center",
                        alignItems: "center",
                        marginRight: 10,
                      }}
                    >
                      <Text style={{ color: palette.color, fontWeight: "700" }}>
                        {member?.[0]?.toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <Text style={{ fontWeight: "700", color: colors.text }}>
                        {member}
                        {member === currentUserName ? " (You)" : ""}
                      </Text>
                      <Text style={{ color: colors.subtext, fontSize: 12 }}>
                        {percent}%
                      </Text>
                    </View>
                  </View>

                  <View style={{ alignItems: "flex-end" }}>
                    <Text
                      style={{
                        color: paid ? colors.success : colors.danger,
                        fontWeight: "700",
                        fontSize: 13,
                      }}
                    >
                      {paid ? "paid" : "owes"}
                    </Text>
                    <Text style={{ color: colors.text, marginTop: 2 }}>
                      ₹{((expense.amount * percent) / 100).toFixed(2)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Personal summary */}
          {(owedToMe.length > 0 || iOwe) && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: colors.primaryTint,
                borderRadius: 16,
                padding: 18,
                marginBottom: 16,
              }}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: colors.card,
                  justifyContent: "center",
                  alignItems: "center",
                  marginRight: 14,
                }}
              >
                <Ionicons name="wallet" size={22} color={colors.primary} />
              </View>

              <View style={{ flex: 1 }}>
                {iOwe ? (
                  <>
                    <Text
                      style={{ color: colors.danger, fontWeight: "700", fontSize: 15 }}
                    >
                      You owe {iOwe.member}
                    </Text>
                    <Text
                      style={{
                        color: colors.danger,
                        fontWeight: "800",
                        fontSize: 26,
                        marginTop: 2,
                      }}
                    >
                      ₹{iOwe.amount.toFixed(2)}
                    </Text>
                  </>
                ) : owedToMe.length === 1 ? (
                  <>
                    <Text
                      style={{ color: colors.success, fontWeight: "700", fontSize: 15 }}
                    >
                      {owedToMe[0].member} owes you
                    </Text>
                    <Text
                      style={{
                        color: colors.success,
                        fontWeight: "800",
                        fontSize: 26,
                        marginTop: 2,
                      }}
                    >
                      ₹{owedToMe[0].amount.toFixed(2)}
                    </Text>
                  </>
                ) : (
                  owedToMe.map((o, i) => (
                    <Text
                      key={o.member}
                      style={{
                        color: colors.success,
                        fontWeight: "600",
                        fontSize: 15,
                        marginTop: i > 0 ? 6 : 0,
                      }}
                    >
                      {o.member} owes you ₹{o.amount.toFixed(2)}
                    </Text>
                  ))
                )}
              </View>
            </View>
          )}

          {/* Remind CTA — only when exactly one person owes the current user */}
          {owedToMe.length === 1 && (
            <TouchableOpacity
              onPress={() =>
                remindPerson(owedToMe[0].member, owedToMe[0].amount)
              }
              style={{
                flexDirection: "row",
                justifyContent: "center",
                alignItems: "center",
                backgroundColor: colors.primary,
                borderRadius: 16,
                padding: 18,
              }}
            >
              <Ionicons
                name="chatbubble-ellipses"
                size={20}
                color="#fff"
                style={{ marginRight: 10 }}
              />
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>
                Remind {owedToMe[0].member}
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// HIDE THIS SCREEN FROM TABS
export const options = {
  tabBarButton: () => null,
};
