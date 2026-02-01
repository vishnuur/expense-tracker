import { Ionicons } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";

export default function SelectedUserChips({ users, setUsers }: any) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 12 }}>
      {users.map((u: any) => (
        <View
          key={u.uid}
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "#e8f0ff",
            padding: 6,
            borderRadius: 20,
            marginRight: 8,
            marginBottom: 8,
          }}
        >
          <Text style={{ color: "#1779ff", marginRight: 6 }}>{u.name}</Text>
          <TouchableOpacity
            onPress={() => setUsers(users.filter((x: any) => x.uid !== u.uid))}
          >
            <Ionicons name="close" size={16} color="#1779ff" />
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}
