import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity } from "react-native";


export default function GroupCard({ group }) {
    const router = useRouter();

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/group/${group.id}`)}
    >
      <Text style={styles.title}>{group.title}</Text>
      <Text style={styles.subtitle}>{group.members?.length || 0} members</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#f9f9f9",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
  },
  subtitle: {
    marginTop: 4,
    color: "#666",
  },
});
