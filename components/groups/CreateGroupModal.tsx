import IconColorPicker from "@/components/IconColorPicker";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { useRef } from "react";
import {
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { CATEGORY_ICON_CHOICES } from "../../constants/categoryIcons";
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
  icon,
  setIcon,
  palette,
  setPalette,
  addGroup,
}: any) {
  const { colors } = useAppTheme();
  const scrollRef = useRef<ScrollView>(null);

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: "92%",
            backgroundColor: colors.card,
            borderRadius: 20,
            padding: 20,
            maxHeight: "85%",
            shadowColor: "#000",
            shadowOpacity: 0.15,
            shadowRadius: 12,
            elevation: 8,
          }}
        >
          <Text
            style={{
              fontSize: 22,
              fontWeight: "700",
              marginBottom: 20,
              color: colors.primary,
              textAlign: "center",
            }}
          >
            Create New Group
          </Text>

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={{ paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Group Title */}
            <TextInput
              placeholder="Group Title"
              placeholderTextColor={colors.placeholder}
              value={newGroupTitle}
              onChangeText={setNewGroupTitle}
              style={{
                borderWidth: 1,
                borderColor: colors.inputBorder,
                borderRadius: 12,
                padding: 14,
                marginBottom: 16,
                backgroundColor: colors.inputBackground,
                color: colors.text,
              }}
            />

            <IconColorPicker
              icon={icon || CATEGORY_ICON_CHOICES[0]}
              setIcon={setIcon}
              palette={palette}
              setPalette={setPalette}
            />
            {icon && (
              <TouchableOpacity
                onPress={() => setIcon(null)}
                style={{ alignSelf: "center", marginBottom: 16, marginTop: -8 }}
              >
                <Text style={{ color: colors.danger, fontWeight: "600", fontSize: 13 }}>
                  Remove icon
                </Text>
              </TouchableOpacity>
            )}

            <Text style={{ fontWeight: "600", color: colors.text, marginBottom: 8 }}>Members</Text>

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
              scrollViewRef={scrollRef}
            />
          </ScrollView>

          {/* Buttons — fixed outside the ScrollView so they're always
              reachable without scrolling */}
          <View style={{ flexDirection: "row", marginTop: 20 }}>
            <TouchableOpacity
              style={{
                flex: 1,
                padding: 16,
                borderRadius: 12,
                backgroundColor: colors.chipBg,
                alignItems: "center",
                marginRight: 8,
              }}
              onPress={onClose}
            >
              <Text style={{ fontWeight: "600", color: colors.text }}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                flex: 1,
                padding: 16,
                borderRadius: 12,
                backgroundColor: colors.primary,
                alignItems: "center",
                marginLeft: 8,
              }}
              onPress={addGroup}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>Create</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
