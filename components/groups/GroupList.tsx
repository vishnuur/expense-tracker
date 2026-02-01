import { FlatList, Text } from "react-native";
import GroupCard from "./GroupCard";

export default function GroupList({ groups, router, onDelete }: any) {
  if (!groups.length) {
    return (
      <Text style={{ textAlign: "center", marginTop: 50 }}>
        No groups yet. Tap +
      </Text>
    );
  }

  return (
    <FlatList
      data={groups}
      keyExtractor={(i) => i.id}
      renderItem={({ item }) => (
        <GroupCard
          item={item}
          onPress={() => router.push(`/group/${item.id}`)}
          onDelete={() => onDelete(item.id, item.title)}
        />
      )}
      contentContainerStyle={{ paddingBottom: 140 }}
    />
  );
}
