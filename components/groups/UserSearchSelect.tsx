import { FlatList, Text, TextInput, TouchableOpacity } from "react-native";

export default function UserSearchSelect({
  searchText,
  setSearchText,
  results,
  selectedUsers,
  setSelectedUsers,
}: any) {
  return (
    <>
      <TextInput
        placeholder="Search users"
        value={searchText}
        onChangeText={setSearchText}
        style={{
          borderWidth: 1,
          borderColor: "#ccc",
          borderRadius: 10,
          padding: 12,
          marginBottom: 12,
        }}
      />

      <FlatList
        data={results}
        keyExtractor={(i) => i.uid}
        renderItem={({ item }) => {
          const selected = selectedUsers.some((u: any) => u.uid === item.uid);

          return (
            <TouchableOpacity
              onPress={() =>
                !selected && setSelectedUsers([...selectedUsers, item])
              }
              style={{ padding: 12 }}
            >
              <Text>{item.name}</Text>
              <Text style={{ color: "#666", fontSize: 12 }}>{item.email}</Text>
            </TouchableOpacity>
          );
        }}
      />
    </>
  );
}
