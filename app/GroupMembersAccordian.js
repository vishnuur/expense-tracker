import { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { db } from "../firebaseConfig";

console.log(db, "dbcehck");
export default function GroupMembersAccordion({ members }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={{ marginTop: 12 }}>
      <TouchableOpacity
        onPress={() => setExpanded(!expanded)}
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingVertical: 8,
          borderBottomWidth: 1,
          borderColor: "#ccc",
        }}
      >
        <Text style={{ fontWeight: "600", fontSize: 16 }}>Members</Text>
        <Text style={{ fontSize: 16 }}>{expanded ? "-" : "+"}</Text>
      </TouchableOpacity>

      {expanded &&
        members.map((m) => (
          <Text
            key={m.id}
            style={{ paddingLeft: 12, paddingVertical: 4, fontSize: 14 }}
          >
            • {m.name}
          </Text>
        ))}
    </View>
  );
}
