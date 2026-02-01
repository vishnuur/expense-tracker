import { searchUsers } from "@/hooks/useUserSearch";
import { Ionicons } from "@expo/vector-icons";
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
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { auth, db } from "../../firebaseConfig";

import { useNavigation, useRouter } from "expo-router";
import { calculateNetBalances } from "../../utils/balances";

const PRIMARY_COLOR = "#4e9cff";
const SECONDARY_COLOR = "#ff7f50";
const BG_COLOR = "#f0f4f8";
const CARD_BG = "#ffffff";

export default function HomeScreen() {
  const router = useRouter();
  const [groups, setGroups] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState("");
  const [allUsers, setAllUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const navigation = useNavigation();

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const q = query(
      collection(db, "groups"),
      where("memberIds", "array-contains", uid)
    );

    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setGroups(data);
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    const q = searchText.trim().toLowerCase();

    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    console.log(q, "searching for users");
    let active = true;

    setSearchLoading(true);

    searchUsers(q).then((users) => {
      if (!active) return;
      console.log(users, "searched users");
      const currentUid = auth.currentUser?.uid;

      setSearchResults(users.filter((u) => u.uid !== currentUid));
      setSearchLoading(false);
    });

    return () => {
      active = false;
    };
  }, [searchText]);

  const deleteGroup = async (groupId) => {
    try {
      await deleteDoc(doc(db, "groups", groupId));
    } catch (error) {
      console.log("Error deleting group", error);
    }
  };

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={handleLogout} style={{ marginRight: 12 }}>
          <Ionicons name="log-out-outline" size={22} color="#ff4d4f" />
        </TouchableOpacity>
      ),
      title: "Expense Tracker",
    });
  }, [navigation]);

  const handleLogout = async () => {
    await signOut(auth);
    router.replace("/auth/login");
  };

  const addGroup = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    if (!newGroupTitle.trim()) {
      Alert.alert("Error", "Group title required");
      return;
    }
    const uniqueUsersMap = new Map();

    // 🔹 current user profile
    // 🔹 current user
    const currentSnap = await getDoc(doc(db, "userDirectory", currentUser.uid));
    const currentProfile = currentSnap.data();

    uniqueUsersMap.set(currentUser.uid, {
      uid: currentUser.uid,
      name: currentProfile?.name || currentUser.email.split("@")[0],
      role: "owner",
    });

    // 🔹 selected users
    for (const u of selectedUsers) {
      const uid = u.uid;

      if (!uniqueUsersMap.has(uid)) {
        const snap = await getDoc(doc(db, "userDirectory", uid));
        const profile = snap.data();

        uniqueUsersMap.set(uid, {
          uid,
          name: profile?.name || u.email.split("@")[0],
          role: "member",
        });
      }
    }

    const members = Array.from(uniqueUsersMap.values());

    const groupRef = doc(collection(db, "groups"));

    await setDoc(groupRef, {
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
  };

  // const addMemberInput = () => {
  //   setNewGroupMembers([...newGroupMembers, '']);
  // };

  // const updateMemberName = (text, index) => {
  //   const updatedMembers = [...newGroupMembers];
  //   updatedMembers[index] = text;
  //   setNewGroupMembers(updatedMembers);
  // };

  const confirmDeleteGroup = (groupId, groupTitle) => {
    Alert.alert(
      "Delete Group",
      `Are you sure you want to delete "${groupTitle}"? This will remove all its expenses and data.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteGroup(groupId),
        },
      ]
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#f5f5f5", padding: 16 }}>
      {groups.length === 0 ? (
        <Text
          style={{
            marginTop: 50,
            textAlign: "center",
            color: "#888",
            fontSize: 16,
          }}
        >
          No groups yet. Tap + to add one.
        </Text>
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => {
            const simplifiedBalances = calculateNetBalances(item);

            return (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: BG_COLOR,
                  padding: 16,
                  borderRadius: 12,
                  marginVertical: 8,
                  shadowColor: "#000",
                  shadowOpacity: 0.05,
                  shadowRadius: 5,
                  elevation: 2,
                }}
              >
                {/* Group details */}
                <TouchableOpacity
                  style={{ flex: 1, marginRight: 12 }}
                  onPress={() => router.push(`/group/${item.id}`)}
                >
                  <Text
                    style={{
                      fontWeight: "700",
                      fontSize: 16,
                      color: "#222",
                      marginBottom: 6,
                    }}
                  >
                    {item.title}
                  </Text>

                  {simplifiedBalances.length === 0 ? (
                    <Text style={{ color: "#888", fontSize: 12 }}>
                      All settled up
                    </Text>
                  ) : (
                    simplifiedBalances.map((b, idx) => (
                      <Text key={idx} style={{ color: "#555", fontSize: 12 }}>
                        {b}
                      </Text>
                    ))
                  )}
                </TouchableOpacity>

                {/* Delete Button */}
                <TouchableOpacity
                  onPress={() => confirmDeleteGroup(item.id, item.title)}
                  style={{
                    padding: 8,
                    backgroundColor: "#fee",
                    borderRadius: 8,
                  }}
                >
                  <Ionicons name="trash" size={20} color="#ff4d4d" />
                </TouchableOpacity>
              </View>
            );
          }}
          contentContainerStyle={{ paddingBottom: 140 }}
        />
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={{
          position: "absolute",
          right: 20,
          bottom: 30,
          backgroundColor: PRIMARY_COLOR,
          width: 60,
          height: 60,
          borderRadius: 30,
          justifyContent: "center",
          alignItems: "center",
          shadowColor: PRIMARY_COLOR,
          shadowOpacity: 0.3,
          shadowRadius: 6,
          elevation: 4,
        }}
        onPress={() => setModalVisible(true)}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* Create Group Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: "92%",
              backgroundColor: "#fff",
              borderRadius: 20,
              padding: 20,
              maxHeight: "85%",
              shadowColor: "#000",
              shadowOpacity: 0.15,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: "700",
                  marginBottom: 20,
                  color: PRIMARY_COLOR,
                }}
              >
                Create New Group
              </Text>

              <TextInput
                style={{
                  borderWidth: 1,
                  borderColor: "#ccc",
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 16,
                  backgroundColor: "#f9f9f9",
                }}
                placeholderTextColor="#888"
                placeholder="Group Title"
                value={newGroupTitle}
                onChangeText={setNewGroupTitle}
              />

              <Text
                style={{ marginBottom: 8, fontWeight: "600", color: "#333" }}
              >
                Members
              </Text>
              <TextInput
                placeholder="Search users"
                value={searchText}
                onChangeText={(t) => {
                  setSearchText(t);
                  setIsSearching(true);
                }}
                style={styles.searchInput}
              />

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  marginBottom: 12,
                }}
              >
                {selectedUsers.map((u) => (
                  <View
                    key={u.uid}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: "#e8f0ff",
                      paddingVertical: 6,
                      paddingHorizontal: 10,
                      borderRadius: 20,
                      marginRight: 8,
                      marginBottom: 8,
                    }}
                  >
                    <Text
                      style={{
                        color: "#1779ff",
                        fontWeight: "600",
                        marginRight: 6,
                      }}
                    >
                      {u.name}
                    </Text>

                    <TouchableOpacity
                      onPress={() =>
                        setSelectedUsers(
                          selectedUsers.filter((x) => x.uid !== u.uid)
                        )
                      }
                    >
                      <Ionicons name="close" size={16} color="#1779ff" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
              {isSearching && searchResults.length > 0 && (
                <FlatList
                  data={searchResults}
                  keyExtractor={(item) => item.uid}
                  style={styles.listContainer}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item }) => {
                    const isSelected = selectedUsers.some(
                      (u) => u.uid === item.uid
                    );

                    return (
                      <TouchableOpacity
                        onPress={() => {
                          if (!isSelected) {
                            setSelectedUsers([...selectedUsers, item]);
                            setSearchText("");
                            setSearchResults([]);
                            setIsSearching(false);
                          }
                        }}
                        style={[
                          styles.userItem,
                          isSelected && styles.selectedItem,
                        ]}
                      >
                        <Text style={styles.userName}>{item.name}</Text>
                        <Text style={styles.userEmail}>{item.email}</Text>
                      </TouchableOpacity>
                    );
                  }}
                />
              )}

              {/* <TouchableOpacity
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: "#1779ff",
              alignItems: "center",
              marginBottom: 24,
              shadowColor: "#1779ff",
              shadowOpacity: 0.3,
              shadowRadius: 6,
              elevation: 3,
            }}
            onPress={addMemberInput}
          >
            <Text style={{ color: "#fff", fontWeight: "600" }}>+ Add Member</Text>
          </TouchableOpacity> */}

              <View style={{ flexDirection: "row" }}>
                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: "#ccc",
                    alignItems: "center",
                    marginRight: 8,
                  }}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={{ fontWeight: "600", color: "#333" }}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flex: 1,
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: "#1779ff",
                    alignItems: "center",
                    marginLeft: 8,
                    shadowColor: "#1779ff",
                    shadowOpacity: 0.3,
                    shadowRadius: 6,
                    elevation: 3,
                  }}
                  onPress={addGroup}
                >
                  <Text style={{ color: "#fff", fontWeight: "600" }}>
                    Create
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  searchInput: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    backgroundColor: "#fff",
    fontSize: 16,
  },

  listContainer: {
    maxHeight: 220, // ⛔ important: don’t let it eat the whole screen
    borderWidth: 1,
    borderColor: "#eee",
    borderRadius: 10,
    backgroundColor: "#fff",
  },

  userItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },

  userName: {
    fontSize: 15,
    fontWeight: "600",
    color: "#222",
  },

  userEmail: {
    fontSize: 13,
    color: "#666",
    marginTop: 2,
  },

  selectedItem: {
    backgroundColor: "#e8f0ff", // visual feedback
  },
});
