import RippleLogo from "@/components/auth/RippleLogo";
import { AUTH_COLORS as COLORS } from "@/constants/authTheme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useState } from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { auth, db } from "../../firebaseConfig";

function buildSearchKeywords(displayName: string, email: string) {
  const text = `${displayName} ${email}`.toLowerCase();
  const keywords = new Set<string>();

  text.split(" ").forEach((word) => {
    let prefix = "";
    for (const char of word) {
      prefix += char;
      keywords.add(prefix);
    }
  });

  return Array.from(keywords);
}

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");

  const router = useRouter();

  const signup = async () => {
    try {
      setError("");
      if (!name.trim()) {
        setError("Name is required");
        return;
      }

      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const uid = cred.user.uid;
      const emailValue = cred.user.email!;
      const displayName = name.trim();

      const searchKeywords = buildSearchKeywords(displayName, emailValue);

      // 🔹 Private user profile
      await setDoc(doc(db, "users", uid), {
        uid,
        name: displayName,
        email: emailValue,
        createdAt: serverTimestamp(),
      });

      // 🔹 Public searchable directory
      await setDoc(doc(db, "userDirectory", uid), {
        uid,
        name: displayName,
        email: emailValue,
        searchKeywords,
      });

      router.replace("/(tabs)");
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          padding: 24,
          justifyContent: "center",
        }}
        keyboardShouldPersistTaps="handled"
      >
        <RippleLogo
          title="Create Account"
          subtitle="Start tracking and managing your expenses"
        />

        {/* Full Name */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            borderWidth: 1,
            borderColor: COLORS.border,
            borderRadius: 14,
            backgroundColor: COLORS.card,
            paddingHorizontal: 16,
            marginBottom: 16,
          }}
        >
          <Ionicons name="person-outline" size={18} color={COLORS.subtext} />
          <TextInput
            placeholder="Full Name"
            placeholderTextColor={COLORS.placeholder}
            value={name}
            onChangeText={setName}
            style={{
              flex: 1,
              paddingVertical: 16,
              paddingHorizontal: 12,
              color: COLORS.text,
              fontSize: 15,
            }}
          />
        </View>

        {/* Email */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            borderWidth: 1,
            borderColor: COLORS.border,
            borderRadius: 14,
            backgroundColor: COLORS.card,
            paddingHorizontal: 16,
            marginBottom: 16,
          }}
        >
          <Ionicons name="mail-outline" size={18} color={COLORS.subtext} />
          <TextInput
            placeholder="Email"
            placeholderTextColor={COLORS.placeholder}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            style={{
              flex: 1,
              paddingVertical: 16,
              paddingHorizontal: 12,
              color: COLORS.text,
              fontSize: 15,
            }}
          />
        </View>

        {/* Password */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            borderWidth: 1,
            borderColor: COLORS.border,
            borderRadius: 14,
            backgroundColor: COLORS.card,
            paddingHorizontal: 16,
          }}
        >
          <Ionicons name="lock-closed-outline" size={18} color={COLORS.subtext} />
          <TextInput
            placeholder="Password"
            placeholderTextColor={COLORS.placeholder}
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
            style={{
              flex: 1,
              paddingVertical: 16,
              paddingHorizontal: 12,
              color: COLORS.text,
              fontSize: 15,
            }}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} hitSlop={10}>
            <Ionicons
              name={showPassword ? "eye-off-outline" : "eye-outline"}
              size={18}
              color={COLORS.subtext}
            />
          </TouchableOpacity>
        </View>

        {error ? (
          <Text style={{ color: COLORS.danger, marginTop: 12, fontSize: 13 }}>{error}</Text>
        ) : null}

        <TouchableOpacity
          onPress={signup}
          style={{
            marginTop: 24,
            backgroundColor: COLORS.primary,
            paddingVertical: 16,
            alignItems: "center",
            borderRadius: 14,
            shadowColor: COLORS.primary,
            shadowOpacity: 0.35,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 4,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Create Account</Text>
        </TouchableOpacity>

        {/* OR divider */}
        <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 24 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
          <Text style={{ marginHorizontal: 12, color: COLORS.subtext, fontSize: 13 }}>OR</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
        </View>

        <TouchableOpacity onPress={() => router.push("/auth/login")}>
          <Text style={{ textAlign: "center", color: COLORS.subtext, fontSize: 14 }}>
            Already have an account?{" "}
            <Text style={{ color: COLORS.primary, fontWeight: "700" }}>Log in</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
