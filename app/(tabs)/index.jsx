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
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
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
  const topGroupCurrentUserName = topGroup?.members?.find(
    (m) => m.uid === auth.currentUser?.uid
  )?.name;

  const topGroupExpenses = (topGroup?.expenses || [])
    .slice()
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  const getExpenseOweLine = (expense) => {
    for (const [member, percent] of Object.entries(expense.split || {})) {
      if (member === expense.paidBy || percent <= 0) continue;

      const owedAmount = (expense.amount * percent) / 100;

      if (expense.paidBy === topGroupCurrentUserName) {
        return { text: `${member} owes you ₹${owedAmount.toFixed(2)}`, type: "lent" };
      }
      if (member === topGroupCurrentUserName) {
        return { text: `You owe ${expense.paidBy} ₹${owedAmount.toFixed(2)}`, type: "owe" };
      }
    }
    return null;
  };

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

        {/* Recent Expenses */}
        {topGroup && (
          <>
            <View style={[styles.sectionHeaderRow, { marginTop: 24 }]}>
              <Text style={styles.sectionTitle}>Recent Expenses</Text>
            </View>

            {topGroupExpenses.length === 0 ? (
              <Text style={styles.emptyText}>No expenses yet.</Text>
            ) : (
              topGroupExpenses.map((expense) => {
                const categoryObj =
                  categories.find((c) => c.id === expense.category) ||
                  categories[0];
                const oweLine = getExpenseOweLine(expense);

                return (
                  <TouchableOpacity
                    key={expense.id}
                    style={styles.expenseRow}
                    onPress={() =>
                      router.push(`/group/${topGroup.id}/expense/${expense.id}`)
                    }
                  >
                    <View
                      style={[
                        styles.expenseIconCircle,
                        { backgroundColor: categoryObj.bg },
                      ]}
                    >
                      <Ionicons
                        name={categoryObj.icon}
                        size={22}
                        color={categoryObj.color}
                      />
                    </View>

                    <View style={{ flex: 1, marginLeft: 14 }}>
                      <Text style={styles.expenseName}>{expense.name}</Text>
                      {oweLine && (
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: "600",
                            marginTop: 2,
                            color: oweLine.type === "owe" ? "#e53935" : "#2e7d32",
                          }}
                        >
                          {oweLine.text}
                        </Text>
                      )}
                    </View>

                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={styles.expenseAmount}>₹{expense.amount}</Text>
                      <Text style={styles.expenseDate}>
                        {new Date(expense.date).toLocaleDateString()}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}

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
