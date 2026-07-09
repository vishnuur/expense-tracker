import { useAppTheme } from "@/contexts/AppThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";

export default function UserSearchSelect({
  searchText,
  setSearchText,
  results,
  selectedUsers,
  setSelectedUsers,
  scrollViewRef,
}: any) {
  const { colors } = useAppTheme();
  const hadResults = useRef(false);

  // Auto-scroll the parent modal so a newly-appeared result is actually
  // visible — otherwise it can land below the fold under the icon/color
  // picker and member chips with no indication it's there.
  useEffect(() => {
    if (results.length > 0 && !hadResults.current) {
      requestAnimationFrame(() => {
        scrollViewRef?.current?.scrollToEnd({ animated: true });
      });
    }
    hadResults.current = results.length > 0;
  }, [results, scrollViewRef]);

  return (
    <View>
      <TextInput
        placeholder="Search users"
        placeholderTextColor={colors.placeholder}
        value={searchText}
        onChangeText={setSearchText}
        style={{
          borderWidth: 1,
          borderColor: colors.inputBorder,
          borderRadius: 10,
          padding: 12,
          backgroundColor: colors.inputBackground,
          color: colors.text,
        }}
      />

      {/* Styled as a dropdown attached to the search field — rendered as a
          plain list (results are capped at 10 by the query) rather than a
          FlatList, since a virtualized list nested inside the modal's
          ScrollView would sometimes fail to reflect new results live while
          the keyboard was open. */}
      {results.length > 0 && (
        <View
          style={{
            marginTop: 4,
            marginBottom: 8,
            backgroundColor: colors.card,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: "hidden",
            shadowColor: "#000",
            shadowOpacity: 0.1,
            shadowRadius: 6,
            elevation: 3,
          }}
        >
          {results.map((item: any, idx: number) => {
            const selected = selectedUsers.some((u: any) => u.uid === item.uid);

            return (
              <TouchableOpacity
                key={item.uid}
                onPress={() =>
                  !selected && setSelectedUsers([...selectedUsers, item])
                }
                disabled={selected}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  padding: 12,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderTopColor: colors.divider,
                  opacity: selected ? 0.5 : 1,
                }}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: colors.primaryTint,
                    justifyContent: "center",
                    alignItems: "center",
                    marginRight: 10,
                  }}
                >
                  <Ionicons name="person" size={16} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "600" }}>{item.name}</Text>
                  <Text style={{ color: colors.subtext, fontSize: 12 }}>{item.email}</Text>
                </View>
                <Ionicons
                  name={selected ? "checkmark-circle" : "add-circle-outline"}
                  size={22}
                  color={selected ? colors.success : colors.primary}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}
