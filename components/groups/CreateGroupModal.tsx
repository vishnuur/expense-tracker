import { PRIMARY_COLOR } from "@/app/(tabs)/homeStyle";
import {
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import SelectedUserChips from "./SelectedUserChips";
import UserSearchSelect from "./UserSearchSelect";

export default function CreateGroupModal({
  visible,
  onClose,
  newGroupTitle,
  setNewGroupTitle,
  searchText,
  setSearchText,
  searchResults,
  selectedUsers,
  setSelectedUsers,
  addGroup,
}: any) {
  return (
    <Modal visible={visible} animationType="slide" transparent>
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

            {/* Group Title */}
            <TextInput
              placeholder="Group Title"
              value={newGroupTitle}
              onChangeText={setNewGroupTitle}
              style={{
                borderWidth: 1,
                borderColor: "#ccc",
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
                backgroundColor: "#f9f9f9",
              }}
            />

            <Text style={{ fontWeight: "600", marginBottom: 8 }}>Members</Text>

            {/* Selected User Chips */}
            <SelectedUserChips
              users={selectedUsers}
              setUsers={setSelectedUsers}
            />

            {/* Search & Select Users */}
            <UserSearchSelect
              searchText={searchText}
              setSearchText={setSearchText}
              results={searchResults}
              selectedUsers={selectedUsers}
              setSelectedUsers={setSelectedUsers}
            />

            {/* Buttons */}
            <View style={{ flexDirection: "row", marginTop: 20 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  padding: 16,
                  borderRadius: 12,
                  backgroundColor: "#ccc",
                  alignItems: "center",
                  marginRight: 8,
                }}
                onPress={onClose}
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
  );
}
