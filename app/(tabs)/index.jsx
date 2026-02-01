import CreateGroupModal from "@/components/groups/CreateGroupModal";
import GroupList from "@/components/groups/GroupList";
import { searchUsers } from "@/hooks/useUserSearch";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRouter } from "expo-router";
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
import { Alert, TouchableOpacity, View } from "react-native";
import { auth, db } from "../../firebaseConfig";
import styles from "./homeStyle";

export default function HomeScreen() {
  const router = useRouter();
  const navigation = useNavigation();

  const [groups, setGroups] = useState([]);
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

  /* ---------------- NAV HEADER ---------------- */
  useEffect(() => {
    navigation.setOptions({
      title: "Expense Tracker",
      headerRight: () => (
        <TouchableOpacity onPress={handleLogout} style={{ marginRight: 12 }}>
          <Ionicons name="log-out-outline" size={22} color="#ff4d4f" />
        </TouchableOpacity>
      ),
    });
  }, [navigation]);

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

  return (
    <View style={styles.screen}>
      <GroupList
        groups={groups}
        router={router}
        onDelete={confirmDeleteGroup}
      />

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
    </View>
  );
}
