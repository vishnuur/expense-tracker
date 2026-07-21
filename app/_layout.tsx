import CoinDropLoader from "@/components/CoinDropLoader";
import { AppThemeProvider, useAppTheme } from "@/contexts/AppThemeContext";
import { useAuth } from "@/hooks/useAuth";
import { useLocationPermission } from "@/hooks/useLocationPermission";
import { useSmsExpenseDetector } from "@/hooks/useSmsExpenseDetector";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack, useRouter, useSegments } from "expo-router";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <RootLayoutInner />
    </AppThemeProvider>
  );
}

function RootLayoutInner() {
  const { scheme, colors } = useAppTheme();
  const { user, loading, pushPermissionSettled } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  const smsPermissionSettled = useSmsExpenseDetector(
    !!user && pushPermissionSettled
  );
  // Last in the chain — see hooks/useLocationPermission.ts and the
  // android-permission-race memory for why each of these three requests
  // (push, SMS, location) has to wait for the previous one to settle.
  useLocationPermission(!!user && smsPermissionSettled);

  // Handles taps on the "Remind" push notification (see
  // utils/pushNotifications.ts) — the SMS-detected-expense notification is
  // now a native Android notification with its own deep link instead (see
  // app/sms-expense.tsx), so it doesn't go through this response API at all.
  useEffect(() => {
    const handleResponse = (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data as any;
      if (data?.groupId) {
        router.push(`/group/${data.groupId}`);
      }
    };

    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) handleResponse(response);
    });

    const sub =
      Notifications.addNotificationResponseReceivedListener(handleResponse);

    return () => sub.remove();
  }, [router]);

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === "auth";

    if (!user && !inAuthGroup) {
      router.replace("/auth/login");
    } else if (user && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [user, loading, segments, router]);

  if (loading) return <CoinDropLoader />;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={scheme === "dark" ? DarkTheme : DefaultTheme}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            headerStyle: { backgroundColor: colors.card },
            headerTintColor: colors.text,
          }}
        >
          <Stack.Screen name="auth" />
          <Stack.Screen name="(tabs)" />
        </Stack>
        <StatusBar style={colors.statusBarStyle} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
