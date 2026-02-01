import { useRouter } from "expo-router";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useState } from "react";
import {
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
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
  const [error, setError] = useState("");
  const [name, setName] = useState("");

  const scheme = useColorScheme();

  const isDark = scheme === "dark";

  const bgColor = isDark ? "#000" : "#fff";
  const textColor = isDark ? "#fff" : "#000";
  const inputBg = isDark ? "#111" : "#fff";
  const borderColor = isDark ? "#333" : "#ccc";
  const placeholderColor = isDark ? "#888" : "#999";
  const router = useRouter();

  const signup = async () => {
    try {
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
    <View
      style={{
        flex: 1,
        padding: 24,
        justifyContent: "center",
        backgroundColor: bgColor,
      }}
    >
      <Text
        style={{
          fontSize: 24,
          fontWeight: "700",
          marginBottom: 20,
          color: textColor,
        }}
      >
        Sign Up
      </Text>
      <TextInput
        placeholder="Full Name"
        value={name}
        onChangeText={setName}
        style={{
          borderWidth: 1,
          padding: 12,
          marginBottom: 12,
          backgroundColor: inputBg,
          color: textColor,
          borderColor,
        }}
        placeholderTextColor={placeholderColor}
      />

      <TextInput
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        style={{
          borderWidth: 1,
          padding: 12,
          marginBottom: 12,
          backgroundColor: inputBg,
          color: textColor,
          borderColor,
        }}
        placeholderTextColor={placeholderColor}
      />

      <TextInput
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={{
          borderWidth: 1,
          padding: 12,
          marginBottom: 12,
          backgroundColor: inputBg,
          color: textColor,
          borderColor,
        }}
        placeholderTextColor={placeholderColor}
      />

      {error ? <Text style={{ color: "red" }}>{error}</Text> : null}

      <TouchableOpacity
        onPress={signup}
        style={{
          marginTop: 12,
          backgroundColor: "#1779ff",
          padding: 14,
          alignItems: "center",
          borderRadius: 8,
        }}
      >
        <Text style={{ color: "#fff", fontWeight: "600" }}>Create Account</Text>
      </TouchableOpacity>
    </View>
  );
}
