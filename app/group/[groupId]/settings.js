import IconColorPicker from "@/components/IconColorPicker";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CATEGORY_COLOR_PRESETS, CATEGORY_ICON_CHOICES } from "../../../constants/categoryIcons";
import { db } from "../../../firebaseConfig";
import { initiateGroupDeletion } from "../../../utils/groupDeletion";
import CoinDropLoader from "@/components/CoinDropLoader";

export default function GroupSettingsMenu() {
  const { groupId } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();

  const [group, setGroup] = useState(null);
  const [editGroupModalVisible, setEditGroupModalVisible] = useState(false);
  const [editGroupName, setEditGroupName] = useState("");
  const [editGroupIcon, setEditGroupIcon] = useState(null); // null = no custom icon
  const [editGroupPalette, setEditGroupPalette] = useState(CATEGORY_COLOR_PRESETS[0]);

  useEffect(() => {
    if (!groupId) return;
    const unsub = onSnapshot(doc(db, "groups", groupId), (snap) => {
      if (snap.exists()) setGroup({ id: snap.id, ...snap.data() });
    });
    return () => unsub();
  }, [groupId]);

  const openEditGroupModal = () => {
    if (!group) return;
    setEditGroupName(group.title);
    setEditGroupIcon(group.icon?.name || null);
    setEditGroupPalette(
      group.icon ? { bg: group.icon.bg, color: group.icon.color } : CATEGORY_COLOR_PRESETS[0]
    );
    setEditGroupModalVisible(true);
  };

  const saveGroupEdits = async () => {
    if (!editGroupName.trim()) {
      Alert.alert("Name required", "Please enter a group name.");
      return;
    }

    try {
      await updateDoc(doc(db, "groups", group.id), {
        title: editGroupName.trim(),
        icon: editGroupIcon
          ? { name: editGroupIcon, bg: editGroupPalette.bg, color: editGroupPalette.color }
          : null,
      });
      setEditGroupModalVisible(false);
    } catch (err) {
      console.log("Failed to save group edits", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't save the group. Please check your connection and try again."
      );
    }
  };

  const confirmDeleteGroup = () => {
    Alert.alert(
      "Delete Group",
      `Delete "${group?.title}"? Other members will be notified and can undo this.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await initiateGroupDeletion(group);
              router.replace("/");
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

  if (!group) return <CoinDropLoader />;

  const MenuRow = ({ icon, iconColor, label, onPress, danger }) => (
    <TouchableOpacity
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.card,
        borderRadius: 14,
        padding: 16,
        marginBottom: 10,
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: danger ? colors.dangerBg : colors.primaryTint,
          justifyContent: "center",
          alignItems: "center",
          marginRight: 14,
        }}
      >
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text
        style={{
          flex: 1,
          fontSize: 16,
          fontWeight: "600",
          color: danger ? colors.danger : colors.text,
        }}
      >
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 8,
        }}
      >
        <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text, marginLeft: 12 }}>
          Group Settings
        </Text>
      </View>

      <View style={{ padding: 16 }}>
        <MenuRow
          icon="create-outline"
          iconColor={colors.primary}
          label="Edit Group"
          onPress={openEditGroupModal}
        />
        <MenuRow
          icon="pricetags-outline"
          iconColor={colors.primary}
          label="Categories"
          onPress={() => router.push(`/group/${groupId}/categories`)}
        />
        <MenuRow
          icon="trash-outline"
          iconColor={colors.danger}
          label="Delete Group"
          onPress={confirmDeleteGroup}
          danger
        />
      </View>

      {/* Edit Group Modal */}
      <Modal visible={editGroupModalVisible} animationType="slide" transparent>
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
            <Text style={{ fontSize: 22, fontWeight: "700", marginBottom: 20, color: colors.text }}>
              Edit Group
            </Text>

            <ScrollView
              contentContainerStyle={{ paddingBottom: 8 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <TextInput
                placeholder="Group name"
                placeholderTextColor={colors.placeholder}
                value={editGroupName}
                onChangeText={setEditGroupName}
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
                icon={editGroupIcon || CATEGORY_ICON_CHOICES[0]}
                setIcon={setEditGroupIcon}
                palette={editGroupPalette}
                setPalette={setEditGroupPalette}
              />
              {editGroupIcon && (
                <TouchableOpacity
                  onPress={() => setEditGroupIcon(null)}
                  style={{ alignSelf: "center", marginBottom: 8, marginTop: -8 }}
                >
                  <Text style={{ color: colors.danger, fontWeight: "600", fontSize: 13 }}>
                    Remove icon
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            {/* Fixed buttons — never require scrolling to reach */}
            <View style={{ flexDirection: "row", marginTop: 16 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  padding: 16,
                  borderRadius: 12,
                  backgroundColor: colors.chipBg,
                  alignItems: "center",
                  marginRight: 8,
                }}
                onPress={() => setEditGroupModalVisible(false)}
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
                onPress={saveGroupEdits}
              >
                <Text style={{ color: "#fff", fontWeight: "600" }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
