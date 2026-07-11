import CreateGroupModal from "@/components/groups/CreateGroupModal";
import GroupList from "@/components/groups/GroupList";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { useGroups } from "@/hooks/useGroups";
import { searchUsers } from "@/hooks/useUserSearch";
import {
  confirmGroupDeletionForMe,
  initiateGroupDeletion,
  undoGroupDeletion,
} from "@/utils/groupDeletion";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { categories } from "../../constants/categories";
import { CATEGORY_COLOR_PRESETS } from "../../constants/categoryIcons";
import { auth, db } from "../../firebaseConfig";
import { hasUnseenNotifications } from "../../sms/NotificationStore";
import createHomeStyles from "./homeStyle";

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

// Shared "vs last month" row for the Quick Summary cards — falls back to a
// plain "New" when there's no prior-month baseline to compare against.
const SummaryChange = ({ percentChange, reduced }) => {
  const { colors } = useAppTheme();
  const styles = createHomeStyles(colors);

  if (percentChange === null) {
    return <Text style={styles.summaryChangeSubtext}>New this month</Text>;
  }
  const color = reduced ? colors.success : colors.danger;
  return (
    <Text style={styles.summaryChangeSubtext}>
      <Ionicons name={reduced ? "arrow-down" : "arrow-up"} size={11} color={color} />{" "}
      <Text style={[styles.summaryChangeText, { color }]}>
        {Math.abs(percentChange).toFixed(0)}%
      </Text>{" "}
      vs last mo.
    </Text>
  );
};

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createHomeStyles(colors), [colors]);

  const { groups } = useGroups();
  const [myName, setMyName] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [newGroupIcon, setNewGroupIcon] = useState(null); // null = no custom icon
  const [newGroupPalette, setNewGroupPalette] = useState(CATEGORY_COLOR_PRESETS[0]);
  const [hasUnseen, setHasUnseen] = useState(false);

  // Re-checked every time this screen comes into focus (e.g. returning from
  // the notification list, which is what actually clears the "unseen" flag).
  useFocusEffect(
    useCallback(() => {
      hasUnseenNotifications().then(setHasUnseen);
    }, [])
  );

  /* ---------------- LOAD CURRENT USER'S NAME ---------------- */
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    getDoc(doc(db, "userDirectory", uid)).then((snap) => {
      const profile = snap.data();
      setMyName(
        profile?.name ||
          auth.currentUser?.displayName ||
          auth.currentUser?.email?.split("@")[0] ||
          ""
      );
    });
  }, []);

  /* ---------------- USER SEARCH ---------------- */
  useEffect(() => {
    const q = searchText.trim().toLowerCase();
    if (q.length < 2) return setSearchResults([]);

    let active = true;

    searchUsers(q).then((users) => {
      if (!active) return;
      const currentUid = auth.currentUser?.uid;
      setSearchResults(users.filter((u) => u.uid !== currentUid));
    });

    return () => {
      active = false;
    };
  }, [searchText]);

  /* ---------------- DELETE GROUP ---------------- */
  // Soft delete: flags the group and notifies the other members instead of
  // destroying data outright — see utils/groupDeletion.ts for the full
  // undo/confirm lifecycle.
  const confirmDeleteGroup = (group) => {
    Alert.alert(
      "Delete Group",
      `Delete "${group.title}"? Other members will be notified and can undo this.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await initiateGroupDeletion(group);
            } catch (err) {
              console.log("Failed to delete group", err);
              Alert.alert(
                "Something went wrong",
                "Couldn't delete the group. Please check your connection and try again."
              );
            }
          },
        },
      ]
    );
  };

  const handleUndoDelete = async (group) => {
    try {
      await undoGroupDeletion(group);
    } catch (err) {
      console.log("Failed to undo group deletion", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't undo the deletion. Please try again."
      );
    }
  };

  const handleConfirmDelete = async (group) => {
    try {
      await confirmGroupDeletionForMe(group.id);
    } catch (err) {
      console.log("Failed to confirm group deletion", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't remove the group. Please try again."
      );
    }
  };

  /* ---------------- ADD GROUP ---------------- */
  const addGroup = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    if (!newGroupTitle.trim()) {
      Alert.alert("Error", "Group title required");
      return;
    }

    try {
      const uniqueUsersMap = new Map();

      const currentSnap = await getDoc(
        doc(db, "userDirectory", currentUser.uid)
      );
      const currentProfile = currentSnap.data();

      uniqueUsersMap.set(currentUser.uid, {
        uid: currentUser.uid,
        name: currentProfile?.name || currentUser.email.split("@")[0],
        role: "owner",
      });

      for (const u of selectedUsers) {
        if (!uniqueUsersMap.has(u.uid)) {
          const snap = await getDoc(doc(db, "userDirectory", u.uid));
          const profile = snap.data();

          uniqueUsersMap.set(u.uid, {
            uid: u.uid,
            name: profile?.name || u.email.split("@")[0],
            role: "member",
          });
        }
      }

      const members = Array.from(uniqueUsersMap.values());

      await setDoc(doc(collection(db, "groups")), {
        title: newGroupTitle,
        icon: newGroupIcon
          ? { name: newGroupIcon, bg: newGroupPalette.bg, color: newGroupPalette.color }
          : null,
        members,
        memberIds: members.map((m) => m.uid),
        expenses: [],
        settlements: [],
        createdBy: currentUser.uid,
        createdAt: serverTimestamp(),
      });

      setModalVisible(false);
      setNewGroupTitle("");
      setSelectedUsers([]);
      setSearchText("");
      setNewGroupIcon(null);
      setNewGroupPalette(CATEGORY_COLOR_PRESETS[0]);
    } catch (err) {
      console.log("Failed to create group", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't create the group. Please check your connection and try again."
      );
    }
  };

  const sortedGroups = [...groups].sort(
    (a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
  );
  const topGroup = sortedGroups[0];

  /* ---------------- QUICK SUMMARY: MOST SPENT CATEGORY ---------------- */
  const now = new Date();
  const thisMonthKey = now.toISOString().slice(0, 7);
  const lastMonthKey = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    .toISOString()
    .slice(0, 7);

  const categoryTotalsForMonth = (expenses, monthKey) => {
    const totals = {};
    (expenses || []).forEach((e) => {
      if (!e.date?.startsWith(monthKey)) return;
      totals[e.category] = (totals[e.category] || 0) + Number(e.amount);
    });
    return totals;
  };

  const topGroupCategories = topGroup?.categories || categories;

  const thisMonthTotals = categoryTotalsForMonth(topGroup?.expenses, thisMonthKey);
  const topCategoryId = Object.entries(thisMonthTotals).sort(
    (a, b) => b[1] - a[1]
  )[0]?.[0];
  const topCategoryAmount = topCategoryId ? thisMonthTotals[topCategoryId] : 0;
  const topCategoryObj =
    topGroupCategories.find((c) => c.id === topCategoryId) || topGroupCategories[0];

  const lastMonthTotals = categoryTotalsForMonth(topGroup?.expenses, lastMonthKey);
  const topCategoryLastMonthAmount = topCategoryId
    ? lastMonthTotals[topCategoryId] || 0
    : 0;

  const categoryPercentChange =
    topCategoryLastMonthAmount > 0
      ? ((topCategoryAmount - topCategoryLastMonthAmount) /
          topCategoryLastMonthAmount) *
        100
      : null;
  const categorySpendReduced =
    categoryPercentChange !== null && categoryPercentChange < 0;

  /* ---------------- QUICK SUMMARY: TOTAL SPENT ---------------- */
  const expensesForMonth = (expenses, monthKey) =>
    (expenses || []).filter((e) => e.date?.startsWith(monthKey));

  const thisMonthExpenses = expensesForMonth(topGroup?.expenses, thisMonthKey);
  const lastMonthExpenses = expensesForMonth(topGroup?.expenses, lastMonthKey);

  const totalThisMonth = thisMonthExpenses.reduce(
    (sum, e) => sum + Number(e.amount),
    0
  );
  const totalLastMonth = lastMonthExpenses.reduce(
    (sum, e) => sum + Number(e.amount),
    0
  );

  const totalPercentChange =
    totalLastMonth > 0
      ? ((totalThisMonth - totalLastMonth) / totalLastMonth) * 100
      : null;
  const totalSpendReduced = totalPercentChange !== null && totalPercentChange < 0;

  /* ---------------- QUICK SUMMARY: BIGGEST SINGLE EXPENSE ---------------- */
  const biggestExpense = thisMonthExpenses.reduce(
    (max, e) => (!max || Number(e.amount) > Number(max.amount) ? e : max),
    null
  );
  const biggestLastMonthAmount = lastMonthExpenses.reduce(
    (max, e) => Math.max(max, Number(e.amount)),
    0
  );
  const biggestPercentChange =
    biggestExpense && biggestLastMonthAmount > 0
      ? ((Number(biggestExpense.amount) - biggestLastMonthAmount) /
          biggestLastMonthAmount) *
        100
      : null;
  const biggestSpendReduced =
    biggestPercentChange !== null && biggestPercentChange < 0;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      {/* Header — fixed above the scroll area, not part of it */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.headerTitle}>Expense Tracker</Text>
          <Text style={styles.headerGreeting}>
            {getGreeting()}
            {myName ? `, ${myName}` : ""} 👋
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity
            onPress={() => router.push("/notifications")}
            style={[styles.logoutBtn, { marginRight: 8 }]}
          >
            <Ionicons name="notifications-outline" size={26} color={colors.primary} />
            {hasUnseen && <View style={styles.notificationDot} />}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push("/account")}
            style={styles.logoutBtn}
          >
            <Ionicons name="person-circle-outline" size={28} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ marginHorizontal: -12 }}
        contentContainerStyle={{ paddingHorizontal: 12 }}
      >
        {/* Your Groups — heading is skipped when empty since the empty
            state below already introduces itself ("No groups yet"). */}
        {sortedGroups.length > 0 && (
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Your Groups</Text>
          </View>
        )}

        <GroupList
          groups={sortedGroups}
          router={router}
          onDelete={confirmDeleteGroup}
          onUndoDelete={handleUndoDelete}
          onConfirmDelete={handleConfirmDelete}
          onCreatePress={() => setModalVisible(true)}
        />

        {/* Quick Summary */}
        {topGroup && (
          <>
            <View style={[styles.sectionHeaderRow, { marginTop: 24 }]}>
              <Text style={styles.sectionTitle}>Quick Summary</Text>
              <Text style={styles.summaryPeriodLabel}>This month</Text>
            </View>

            {!topCategoryId ? (
              <Text style={styles.emptyText}>No expenses yet this month.</Text>
            ) : (
              <View style={styles.summaryRow}>
                <View style={[styles.summaryCard, { marginRight: 10 }]}>
                  <View
                    style={[
                      styles.summaryIconCircle,
                      { backgroundColor: colors.primaryTint },
                    ]}
                  >
                    <Ionicons name="wallet" size={18} color={colors.primary} />
                  </View>
                  <Text style={styles.summaryLabel}>Total Expenses</Text>
                  <Text style={styles.summaryValue}>
                    ₹{totalThisMonth.toFixed(0)}
                  </Text>
                  <SummaryChange
                    percentChange={totalPercentChange}
                    reduced={totalSpendReduced}
                  />
                </View>

                <View style={[styles.summaryCard, { marginRight: 10 }]}>
                  <View
                    style={[
                      styles.summaryIconCircle,
                      { backgroundColor: colors.dangerBg },
                    ]}
                  >
                    <Ionicons name="trophy" size={18} color={colors.danger} />
                  </View>
                  <Text style={styles.summaryLabel}>
                    Biggest Expense: {biggestExpense.name}
                  </Text>
                  <Text style={styles.summaryValue}>
                    ₹{Number(biggestExpense.amount).toFixed(0)}
                  </Text>
                  <SummaryChange
                    percentChange={biggestPercentChange}
                    reduced={biggestSpendReduced}
                  />
                </View>

                <View style={styles.summaryCard}>
                  <View
                    style={[
                      styles.summaryIconCircle,
                      { backgroundColor: topCategoryObj.bg },
                    ]}
                  >
                    <Ionicons
                      name={topCategoryObj.icon}
                      size={18}
                      color={topCategoryObj.color}
                    />
                  </View>
                  <Text style={styles.summaryLabel}>
                    Most Spent: {topCategoryObj.name}
                  </Text>
                  <Text style={styles.summaryValue}>
                    ₹{topCategoryAmount.toFixed(0)}
                  </Text>
                  <SummaryChange
                    percentChange={categoryPercentChange}
                    reduced={categorySpendReduced}
                  />
                </View>
              </View>
            )}
          </>
        )}

        {/* Promo banner */}
        <View style={styles.bannerCard}>
          <View style={styles.bannerImageWrap}>
            <Image
              source={require("../../assets/images/split-expenses-banner.png")}
              style={styles.bannerImage}
              resizeMode="contain"
            />
            <View style={styles.bannerBadge}>
              <Ionicons name="checkmark" size={14} color="#fff" />
            </View>
          </View>
          <View style={styles.bannerTextWrap}>
            <Text style={styles.bannerTitle}>Split Expenses. Stay Clear.</Text>
            <Text style={styles.bannerSubtitle}>
              Track shared expenses, settle up easily, and stay on the same
              page.
            </Text>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      <CreateGroupModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        newGroupTitle={newGroupTitle}
        setNewGroupTitle={setNewGroupTitle}
        searchText={searchText}
        setSearchText={setSearchText}
        searchResults={searchResults}
        selectedUsers={selectedUsers}
        setSelectedUsers={setSelectedUsers}
        icon={newGroupIcon}
        setIcon={setNewGroupIcon}
        palette={newGroupPalette}
        setPalette={setNewGroupPalette}
        addGroup={addGroup}
      />
    </SafeAreaView>
  );
}
