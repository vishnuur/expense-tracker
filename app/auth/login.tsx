import useGoogleAuth from "@/hooks/useGoogleAuth";
import { ensureUserProfile } from "@/utils/createUserProfile";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { onAuthStateChanged, signInWithEmailAndPassword } from "firebase/auth";
import { useEffect, useState } from "react";
import {
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import { auth } from "../../firebaseConfig";

export default function Login() {
  const { promptAsync } = useGoogleAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const scheme = useColorScheme();

  const isDark = scheme === "dark";
  const bgColor = isDark ? "#000" : "#fff";
  const textColor = isDark ? "#fff" : "#000";
  const inputBg = isDark ? "#111" : "#fff";
  const borderColor = isDark ? "#333" : "#ccc";
  const placeholderColor = isDark ? "#888" : "#999";

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        await ensureUserProfile(user);
        router.replace("/(tabs)");
      }
    });
    return unsub;
  }, []);

  const login = async () => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (e: any) {
      setError(e.message);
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
        Login
      </Text>

      <TextInput
        placeholder="Email"
        value={email}
        onChangeText={setEmail}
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
        onPress={login}
        style={{
          marginTop: 12,
          backgroundColor: "#1779ff",
          padding: 14,
          alignItems: "center",
          borderRadius: 8,
        }}
      >
        <Text style={{ color: "#fff", fontWeight: "600" }}>Login</Text>
      </TouchableOpacity>

      {/* GOOGLE BUTTON */}
      <TouchableOpacity
        onPress={() => promptAsync()}
        style={{
          marginTop: 16,
          borderWidth: 1,
          borderColor: "#ddd",
          padding: 14,
          borderRadius: 8,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#fff",
        }}
      >
        <Ionicons name="logo-google" size={18} color="#DB4437" />
        <Text style={{ marginLeft: 10, fontWeight: "600" }}>
          Continue with Google
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => router.push("/auth/signup")}>
        <Text style={{ marginTop: 16, color: "#1779ff" }}>
          Don’t have an account? Sign up
        </Text>
      </TouchableOpacity>
    </View>
  );
}
