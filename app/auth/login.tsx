import RippleLogo from "@/components/auth/RippleLogo";
import { AUTH_COLORS as COLORS } from "@/constants/authTheme";
import useGoogleAuth from "@/hooks/useGoogleAuth";
import { ensureUserProfile } from "@/utils/createUserProfile";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { auth } from "../../firebaseConfig";

// Firebase's raw error messages ("Firebase: Error (auth/invalid-credential).")
// aren't fit to show a user — map the codes we actually expect here to
// plain-language copy, falling back to a generic message for anything else.
function getAuthErrorMessage(e: any): string {
  switch (e?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password. Please try again.";
    case "auth/invalid-email":
      return "That email address doesn't look right.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact support for help.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error. Check your internet connection and try again.";
    default:
      return "Something went wrong. Please try again.";
  }
}

export default function Login() {
  const { promptAsync } = useGoogleAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        await ensureUserProfile(user);
        router.replace("/(tabs)");
      }
    });
    return unsub;
  }, [router]);

  const login = async () => {
    try {
      setError("");
      await signInWithEmailAndPassword(auth, email, password);
    } catch (e: any) {
      setError(getAuthErrorMessage(e));
    }
  };

  const googleLogin = async () => {
    try {
      setError("");
      await promptAsync();
    } catch (e: any) {
      if (e?.code !== "SIGN_IN_CANCELLED" && e?.code !== "-5") {
        setError(e.message || "Google sign-in failed");
      }
    }
  };

  const forgotPassword = async () => {
    if (!email.trim()) {
      Alert.alert("Enter your email", "Type your email above first, then tap \"Forgot password?\" again.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      Alert.alert("Check your inbox", `A password reset link was sent to ${email.trim()}.`);
    } catch (e: any) {
      Alert.alert("Couldn't send reset email", e.message);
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
          title="Welcome back"
          subtitle="Log in to continue managing your expenses"
        />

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

        <TouchableOpacity onPress={forgotPassword} style={{ alignSelf: "flex-end", marginTop: 10 }}>
          <Text style={{ color: COLORS.primary, fontSize: 13, fontWeight: "600" }}>
            Forgot password?
          </Text>
        </TouchableOpacity>

        {error ? (
          <Text style={{ color: COLORS.danger, marginTop: 12, fontSize: 13 }}>{error}</Text>
        ) : null}

        <TouchableOpacity
          onPress={login}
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
          <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>Login</Text>
        </TouchableOpacity>

        {/* OR divider */}
        <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 24 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
          <Text style={{ marginHorizontal: 12, color: COLORS.subtext, fontSize: 13 }}>OR</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: COLORS.border }} />
        </View>

        {/* GOOGLE BUTTON */}
        <TouchableOpacity
          onPress={googleLogin}
          style={{
            borderWidth: 1,
            borderColor: COLORS.border,
            paddingVertical: 16,
            borderRadius: 14,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: COLORS.card,
          }}
        >
          <Ionicons name="logo-google" size={18} color="#DB4437" />
          <Text style={{ marginLeft: 10, fontWeight: "600", color: COLORS.text, fontSize: 15 }}>
            Continue with Google
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push("/auth/signup")} style={{ marginTop: 24 }}>
          <Text style={{ textAlign: "center", color: COLORS.subtext, fontSize: 14 }}>
            Don&rsquo;t have an account?{" "}
            <Text style={{ color: COLORS.primary, fontWeight: "700" }}>Sign up</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
