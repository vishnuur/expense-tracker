import { Ionicons } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";
import { calculateNetBalances } from "../../utils/balances";

export default function GroupCard({ item, onPress, onDelete }: any) {
  const balances = calculateNetBalances(item);

  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        backgroundColor: "#f0f4f8",
        padding: 16,
        borderRadius: 12,
        marginVertical: 8,
        elevation: 2,
      }}
    >
      <TouchableOpacity style={{ flex: 1 }} onPress={onPress}>
        <Text style={{ fontWeight: "700", fontSize: 16 }}>{item.title}</Text>
        {balances.length === 0 ? (
          <Text style={{ color: "#888", fontSize: 12 }}>All settled up</Text>
        ) : (
          balances.map((b, i) => (
            <Text key={i} style={{ fontSize: 12 }}>
              {b}
            </Text>
          ))
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={onDelete}>
        <Ionicons name="trash" size={20} color="#ff4d4d" />
      </TouchableOpacity>
    </View>
  );
}
