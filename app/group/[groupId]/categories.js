import IconColorPicker from "@/components/IconColorPicker";
import { useAppTheme } from "@/contexts/AppThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { arrayUnion, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import uuid from "react-native-uuid";
import { CATEGORY_COLOR_PRESETS, CATEGORY_ICON_CHOICES } from "../../../constants/categoryIcons";
import { categories as DEFAULT_CATEGORIES } from "../../../constants/categories";
import { db } from "../../../firebaseConfig";
import { mutateGroupCategories } from "../../../utils/groupCategories";
import CoinDropLoader from "@/components/CoinDropLoader";

export default function GroupCategorySettings() {
  const { groupId } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useAppTheme();

  const [group, setGroup] = useState(null);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingId, setEditingId] = useState(null); // null while adding a new one
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(CATEGORY_ICON_CHOICES[0]);
  const [palette, setPalette] = useState(CATEGORY_COLOR_PRESETS[0]);
  const [keywords, setKeywords] = useState([]);
  const [keywordInput, setKeywordInput] = useState("");

  useEffect(() => {
    if (!groupId) return;
    const unsub = onSnapshot(doc(db, "groups", groupId), (snap) => {
      if (snap.exists()) setGroup({ id: snap.id, ...snap.data() });
    });
    return () => unsub();
  }, [groupId]);

  const categories = group?.categories || DEFAULT_CATEGORIES;

  const openAddModal = () => {
    setEditingId(null);
    setName("");
    setIcon(CATEGORY_ICON_CHOICES[0]);
    setPalette(CATEGORY_COLOR_PRESETS[0]);
    setKeywords([]);
    setKeywordInput("");
    setEditorVisible(true);
  };

  const openEditModal = (category) => {
    setEditingId(category.id);
    setName(category.name);
    setIcon(category.icon);
    setPalette({ bg: category.bg, color: category.color });
    setKeywords(category.keywords || []);
    setKeywordInput("");
    setEditorVisible(true);
  };

  const addKeywordChip = () => {
    const trimmed = keywordInput.trim().toLowerCase();
    if (!trimmed) return;
    if (!keywords.includes(trimmed)) setKeywords([...keywords, trimmed]);
    setKeywordInput("");
  };

  const removeKeywordChip = (word) => {
    setKeywords(keywords.filter((k) => k !== word));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Name required", "Please enter a category name.");
      return;
    }

    const categoryData = {
      id: editingId || uuid.v4(),
      name: name.trim(),
      icon,
      bg: palette.bg,
      color: palette.color,
      keywords,
    };

    try {
      if (editingId) {
        // Editing/deleting reads the latest doc inside a transaction
        // instead of overwriting the whole array from local state, so a
        // concurrent change elsewhere can't be silently clobbered.
        await mutateGroupCategories(groupId, (current) =>
          current.map((c) => (c.id === editingId ? categoryData : c))
        );
      } else {
        // A pure append is safe via arrayUnion even if someone else is
        // editing a different category in the same group right now.
        await updateDoc(doc(db, "groups", groupId), {
          categories: arrayUnion(categoryData),
        });
      }
      setEditorVisible(false);
    } catch (err) {
      console.log("Failed to save category", err);
      Alert.alert(
        "Something went wrong",
        "Couldn't save the category. Please check your connection and try again."
      );
    }
  };

  const handleDelete = (category) => {
    Alert.alert(
      "Delete Category",
      `Delete "${category.name}"? Expenses already using it keep showing normally with a default look — they won't be changed or removed.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await mutateGroupCategories(groupId, (current) =>
                current.filter((c) => c.id !== category.id)
              );
            } catch (err) {
              console.log("Failed to delete category", err);
              Alert.alert(
                "Something went wrong",
                "Couldn't delete the category. Please check your connection and try again."
              );
            }
          },
        },
      ]
    );
  };

  if (!group) return <CoinDropLoader />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text, marginLeft: 12 }}>
            Categories
          </Text>
        </View>
        <TouchableOpacity onPress={openAddModal} style={{ padding: 4 }}>
          <Ionicons name="add-circle-outline" size={26} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={categories}
        keyExtractor={(c) => c.id}
        removeClippedSubviews={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => openEditModal(item)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.card,
              borderRadius: 14,
              padding: 14,
              marginBottom: 10,
              shadowColor: "#000",
              shadowOpacity: 0.05,
              shadowRadius: 6,
              elevation: 2,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: item.bg,
                justifyContent: "center",
                alignItems: "center",
                marginRight: 14,
              }}
            >
              <Ionicons name={item.icon} size={22} color={item.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>
                {item.name}
              </Text>
              {item.keywords?.length > 0 && (
                <Text style={{ fontSize: 12, color: colors.subtext, marginTop: 2 }} numberOfLines={1}>
                  {item.keywords.join(", ")}
                </Text>
              )}
            </View>
            <TouchableOpacity onPress={() => handleDelete(item)} style={{ padding: 6 }}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />

      {/* Add / Edit Category Modal */}
      <Modal visible={editorVisible} animationType="slide" transparent>
        <View
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: "center",
          }}
        >
          <View
            style={{
              margin: 20,
              backgroundColor: colors.card,
              borderRadius: 16,
              padding: 20,
              maxHeight: "85%",
            }}
          >
            <Text style={{ fontSize: 20, fontWeight: "700", marginBottom: 16, color: colors.text }}>
              {editingId ? "Edit Category" : "Add Category"}
            </Text>

            <ScrollView
              contentContainerStyle={{ paddingBottom: 8 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <TextInput
                placeholder="Category name"
                placeholderTextColor={colors.placeholder}
                value={name}
                onChangeText={setName}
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
                icon={icon}
                setIcon={setIcon}
                palette={palette}
                setPalette={setPalette}
              />

              <Text style={{ fontWeight: "600", color: colors.text, marginBottom: 8 }}>
                Keywords
              </Text>
              <Text style={{ fontSize: 12, color: colors.subtext, marginBottom: 10 }}>
                Expense titles containing these words auto-select this category.
              </Text>

              <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 10 }}>
                {keywords.map((word) => (
                  <View
                    key={word}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: palette.bg,
                      borderRadius: 999,
                      paddingLeft: 12,
                      paddingRight: 6,
                      paddingVertical: 6,
                      margin: 4,
                    }}
                  >
                    <Text style={{ color: palette.color, fontWeight: "600", fontSize: 13 }}>
                      {word}
                    </Text>
                    <TouchableOpacity
                      onPress={() => removeKeywordChip(word)}
                      style={{ marginLeft: 6, padding: 2 }}
                    >
                      <Ionicons name="close-circle" size={16} color={palette.color} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              <View style={{ flexDirection: "row", marginBottom: 4 }}>
                <TextInput
                  placeholder="Add a keyword"
                  placeholderTextColor={colors.placeholder}
                  value={keywordInput}
                  onChangeText={setKeywordInput}
                  onSubmitEditing={addKeywordChip}
                  returnKeyType="done"
                  style={{
                    flex: 1,
                    borderWidth: 1,
                    borderColor: colors.inputBorder,
                    borderRadius: 12,
                    padding: 12,
                    backgroundColor: colors.inputBackground,
                    color: colors.text,
                    marginRight: 8,
                  }}
                />
                <TouchableOpacity
                  onPress={addKeywordChip}
                  style={{
                    paddingHorizontal: 16,
                    borderRadius: 12,
                    backgroundColor: colors.chipBg,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ fontWeight: "600", color: colors.text }}>Add</Text>
                </TouchableOpacity>
              </View>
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
                onPress={() => setEditorVisible(false)}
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
                onPress={handleSave}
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
