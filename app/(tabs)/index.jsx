import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import uuid from 'react-native-uuid';


import { loadGroups, saveGroups } from '@/hooks/storage/groupStorage';
import { useRouter } from 'expo-router';
import { calculateNetBalances } from '../../utils/balances';

const PRIMARY_COLOR = "#4e9cff";
const SECONDARY_COLOR = "#ff7f50";
const BG_COLOR = "#f0f4f8";
const CARD_BG = "#ffffff";

export default function HomeScreen() {
    const router = useRouter();
  const [groups, setGroups] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [newGroupMembers, setNewGroupMembers] = useState(['']); // start with 1 empty member input

  // Load groups from storage
 useEffect(() => {
  const init = async () => {
    const data = await loadGroups();
    setGroups(data);
  };

  init();
}, []);

 

  const addGroup = () => {
    if (!newGroupTitle.trim()) return;

    // Filter out empty member names
    const members = newGroupMembers
      .map(name => name.trim())
      .filter(name => name)
      .map(name => ({ id: uuid.v4(), name }));

    if (members.length === 0) return;

    const newGroup = {
      id: uuid.v4(),
      title: newGroupTitle,
      members,
      expenses: [],
      settlements: [],
      createdAt: new Date().toISOString(),
    };

    const updatedGroups = [...groups, newGroup];
    setGroups(updatedGroups);
    saveGroups(updatedGroups);

    // Reset modal state
    setModalVisible(false);
    setNewGroupTitle('');
    setNewGroupMembers(['']);
  };

  const deleteGroup = async (groupId) => {
  try {
    const updatedGroups = groups.filter((g) => g.id !== groupId);
    setGroups(updatedGroups);
    await saveGroups(updatedGroups);
  } catch (error) {
    console.log("Error deleting group", error);
  }
};
  const addMemberInput = () => {
    setNewGroupMembers([...newGroupMembers, '']);
  };

  const updateMemberName = (text, index) => {
    const updatedMembers = [...newGroupMembers];
    updatedMembers[index] = text;
    setNewGroupMembers(updatedMembers);
  };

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
          <Text style={{ color: "#888", fontSize: 12 }}>All settled up</Text>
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
        backgroundColor: "rgba(0,0,0,0.4)",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          margin: 20,
          backgroundColor: "#fff",
          borderRadius: 16,
          padding: 20,
          maxHeight: "80%",
          shadowColor: "#000",
          shadowOpacity: 0.1,
          shadowRadius: 10,
          elevation: 5,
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

          <Text style={{ marginBottom: 8, fontWeight: "600", color: "#333" }}>
            Members
          </Text>
          {newGroupMembers.map((member, index) => (
            <TextInput
              key={index}
              style={{
                borderWidth: 1,
                borderColor: "#ccc",
                borderRadius: 12,
                padding: 12,
                marginBottom: 12,
                backgroundColor: "#f9f9f9",
              }}
              placeholder={`Member ${index + 1}`}
              placeholderTextColor="#888"
              value={member}
              onChangeText={(text) => updateMemberName(text, index)}
            />
          ))}

          <TouchableOpacity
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
          </TouchableOpacity>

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
              <Text style={{ fontWeight: "600", color: "#333" }}>Cancel</Text>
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
              <Text style={{ color: "#fff", fontWeight: "600" }}>Create</Text>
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
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 20,
    fontSize: 16,
    color: '#888',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    backgroundColor: '#1779ff',
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
  },
  modalContainer: {
    padding: 20,
    paddingBottom: 40,
    backgroundColor: '#fff',
    flexGrow: 1,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  addMemberBtn: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#1779ff',
    borderRadius: 8,
    alignItems: 'center',
  },
  modalBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
});
