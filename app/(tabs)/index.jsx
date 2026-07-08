import CreateGroupModal from "@/components/groups/CreateGroupModal";
import GroupList from "@/components/groups/GroupList";
import { searchUsers } from "@/hooks/useUserSearch";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { signOut } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { useEffect, useState } from "react";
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
import { auth, db } from "../../firebaseConfig";
import styles from "./homeStyle";

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

// Shared "vs last month" row for the Quick Summary cards — falls back to a
// plain "New" when there's no prior-month baseline to compare against.
const SummaryChange = ({ percentChange, reduced }) => {
  if (percentChange === null) {
    return <Text style={styles.summaryChangeSubtext}>New this month</Text>;
  }
  const color = reduced ? "#2e7d32" : "#e53935";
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

  const [groups, setGroups] = useState([]);
  const [myName, setMyName] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState([]);

  /* ---------------- LOAD GROUPS REALTIME ---------------- */
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const q = query(
      collection(db, "groups"),
      where("memberIds", "array-contains", uid)
    );

    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setGroups(data);
    });

    return () => unsub();
  }, []);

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

  const handleLogout = async () => {
    await signOut(auth);
    router.replace("/auth/login");
  };

  /* ---------------- DELETE GROUP ---------------- */
  const confirmDeleteGroup = (groupId, groupTitle) => {
    Alert.alert("Delete Group", `Delete "${groupTitle}" and all its data?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteDoc(doc(db, "groups", groupId)),
      },
    ]);
  };

  /* ---------------- ADD GROUP ---------------- */
  const addGroup = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    if (!newGroupTitle.trim()) {
      Alert.alert("Error", "Group title required");
      return;
    }

    const uniqueUsersMap = new Map();

    const currentSnap = await getDoc(doc(db, "userDirectory", currentUser.uid));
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

  const thisMonthTotals = categoryTotalsForMonth(topGroup?.expenses, thisMonthKey);
  const topCategoryId = Object.entries(thisMonthTotals).sort(
    (a, b) => b[1] - a[1]
  )[0]?.[0];
  const topCategoryAmount = topCategoryId ? thisMonthTotals[topCategoryId] : 0;
  const topCategoryObj =
    categories.find((c) => c.id === topCategoryId) || categories[0];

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
  const biggestExpenseObj = biggestExpense
    ? categories.find((c) => c.id === biggestExpense.category) || categories[0]
    : categories[0];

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
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ marginHorizontal: -12 }}
        contentContainerStyle={{ paddingHorizontal: 12 }}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>Expense Tracker</Text>
            <Text style={styles.headerGreeting}>
              {getGreeting()}
              {myName ? `, ${myName}` : ""} 👋
            </Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={24} color="#ff4d4f" />
          </TouchableOpacity>
        </View>

        {/* Your Groups */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Your Groups</Text>
        </View>

        <GroupList
          groups={sortedGroups}
          router={router}
          onDelete={confirmDeleteGroup}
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
                      { backgroundColor: "#E3ECFB" },
                    ]}
                  >
                    <Ionicons name="wallet" size={18} color="#1779ff" />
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
                      { backgroundColor: biggestExpenseObj.bg },
                    ]}
                  >
                    <Ionicons
                      name={biggestExpenseObj.icon}
                      size={18}
                      color={biggestExpenseObj.color}
                    />
                  </View>
                  <Text style={styles.summaryLabel}>Biggest Expense</Text>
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
        addGroup={addGroup}
      />
    </SafeAreaView>
  );
}
