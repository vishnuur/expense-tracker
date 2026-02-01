import { useRouter } from "expo-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useState } from "react";
import {
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import { auth } from "../../firebaseConfig";

export default function Login() {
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

  fetch("https://www.google.com")
    .then(() => console.log("INTERNET OK"))
    .catch(() => console.log("NO INTERNET"));

  const login = async () => {
    console.log("clicked");
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.replace("/(tabs)");
      console.log("logged in");
    } catch (e: any) {
      console.log(e, "login error");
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

      <TouchableOpacity onPress={() => router.push("/auth/signup")}>
        <Text style={{ marginTop: 16, color: "#1779ff" }}>
          Don’t have an account? Sign up
        </Text>
      </TouchableOpacity>
    </View>
  );
}
