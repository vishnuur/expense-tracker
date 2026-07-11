import CreateGroupModal from "@/components/groups/CreateGroupModal";
import EmptyGroupsState from "@/components/groups/EmptyGroupsState";
import GroupCard from "@/components/groups/GroupCard";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { useGroups } from "@/hooks/useGroups";
import { searchUsers } from "@/hooks/useUserSearch";
import {
  confirmGroupDeletionForMe,
  initiateGroupDeletion,
  undoGroupDeletion,
} from "@/utils/groupDeletion";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { Alert, FlatList, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CATEGORY_COLOR_PRESETS } from "../../constants/categoryIcons";
import { auth, db } from "../../firebaseConfig";
import createHomeStyles from "./homeStyle";

export default function GroupsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createHomeStyles(colors), [colors]);
  const { groups } = useGroups();

  const [modalVisible, setModalVisible] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<any[]>([]);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [newGroupIcon, setNewGroupIcon] = useState<string | null>(null);
  const [newGroupPalette, setNewGroupPalette] = useState(CATEGORY_COLOR_PRESETS[0]);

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

  const confirmDeleteGroup = (group: any) => {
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

  const handleUndoDelete = async (group: any) => {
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

  const handleConfirmDelete = async (group: any) => {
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
        name: currentProfile?.name || currentUser.email?.split("@")[0],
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

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      {sortedGroups.length > 0 && (
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Your Groups</Text>
        </View>
      )}

      {sortedGroups.length === 0 ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <EmptyGroupsState onCreatePress={() => setModalVisible(true)} />
        </ScrollView>
      ) : (
        <FlatList
          data={sortedGroups}
          keyExtractor={(item) => item.id}
          removeClippedSubviews={false}
          contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 120 }}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          renderItem={({ item }) => (
            <GroupCard
              item={item}
              width="100%"
              onPress={() => router.push(`/group/${item.id}`)}
              onDelete={() => confirmDeleteGroup(item)}
              onUndoDelete={() => handleUndoDelete(item)}
              onConfirmDelete={() => handleConfirmDelete(item)}
            />
          )}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => setModalVisible(true)}>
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
