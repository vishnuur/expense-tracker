import { useAppTheme } from "@/contexts/AppThemeContext";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Alert, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../firebaseConfig";

const THEME_OPTIONS: { value: "light" | "dark" | "auto"; label: string; icon: any }[] = [
  { value: "light", label: "Light", icon: "sunny-outline" },
  { value: "dark", label: "Dark", icon: "moon-outline" },
  { value: "auto", label: "Auto", icon: "phone-portrait-outline" },
];

export default function Account() {
  const router = useRouter();
  const { colors, preference, setPreference } = useAppTheme();
  const [name, setName] = useState("");

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    getDoc(doc(db, "userDirectory", uid)).then((snap) => {
      const profile = snap.data();
      setName(
        profile?.name ||
          auth.currentUser?.displayName ||
          auth.currentUser?.email?.split("@")[0] ||
          ""
      );
    });
  }, []);

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          await signOut(auth);
          router.replace("/auth/login");
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.background }}
      edges={["top", "bottom"]}
    >
      {/* Custom header */}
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
        <Text
          style={{ fontSize: 18, fontWeight: "700", color: colors.text, marginLeft: 12 }}
        >
          Account
        </Text>
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        {/* Profile card */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.card,
            borderRadius: 16,
            padding: 20,
            shadowColor: "#000",
            shadowOpacity: 0.05,
            shadowRadius: 8,
            elevation: 2,
            marginBottom: 24,
          }}
        >
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: colors.primaryTint,
              justifyContent: "center",
              alignItems: "center",
              marginRight: 16,
            }}
          >
            <Ionicons name="person" size={28} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.text }}>
              {name || "—"}
            </Text>
            <Text style={{ fontSize: 13, color: colors.subtext, marginTop: 2 }}>
              {auth.currentUser?.email}
            </Text>
          </View>
        </View>

        {/* Theme */}
        <Text
          style={{
            fontSize: 13,
            fontWeight: "600",
            color: colors.subtext,
            marginBottom: 8,
            marginLeft: 4,
          }}
        >
          Appearance
        </Text>
        <View
          style={{
            flexDirection: "row",
            backgroundColor: colors.card,
            borderRadius: 16,
            padding: 8,
            shadowColor: "#000",
            shadowOpacity: 0.05,
            shadowRadius: 8,
            elevation: 2,
            marginBottom: 24,
          }}
        >
          {THEME_OPTIONS.map((opt) => {
            const selected = preference === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => setPreference(opt.value)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 12,
                  borderRadius: 12,
                  backgroundColor: selected ? colors.primaryTint : "transparent",
                  marginHorizontal: 2,
                }}
              >
                <Ionicons
                  name={opt.icon}
                  size={20}
                  color={selected ? colors.primary : colors.subtext}
                />
                <Text
                  style={{
                    marginTop: 4,
                    fontSize: 12,
                    fontWeight: "600",
                    color: selected ? colors.primary : colors.subtext,
                  }}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Logout */}
        <TouchableOpacity
          onPress={handleLogout}
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.card,
            borderRadius: 16,
            padding: 18,
            shadowColor: "#000",
            shadowOpacity: 0.05,
            shadowRadius: 8,
            elevation: 2,
          }}
        >
          <Ionicons name="log-out-outline" size={22} color={colors.danger} />
          <Text
            style={{
              marginLeft: 12,
              fontSize: 16,
              fontWeight: "600",
              color: colors.danger,
            }}
          >
            Log Out
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
