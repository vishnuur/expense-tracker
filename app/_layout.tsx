import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAuth } from "@/hooks/useAuth";
import { useSmsExpenseDetector } from "@/hooks/useSmsExpenseDetector";
import {
  buildAddExpenseRoute,
  getFirstAvailableGroupId,
} from "@/sms/ExpenseNavigation";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack, useRouter, useSegments } from "expo-router";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function RootLayout() {
  const scheme = useColorScheme();
  const { user, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useSmsExpenseDetector(!!user);

  // A notification tap that cold-starts the app can arrive before Firebase
  // Auth has finished restoring the persisted session — at that point
  // `auth.currentUser` isn't populated yet, so resolving "first available
  // group" would silently fail. Stash the response and process it once
  // auth has actually settled (see the effect below).
  const [pendingResponse, setPendingResponse] =
    useState<Notifications.NotificationResponse | null>(null);

  useEffect(() => {
    // Covers the case where the notification tap cold-starts the app —
    // the event listener below only fires for taps while already running.
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) setPendingResponse(response);
    });

    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => setPendingResponse(response)
    );

    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!pendingResponse || loading || !user) return;

    const response = pendingResponse;
    setPendingResponse(null);

    const handleResponse = async () => {
      const data = response.notification.request.content.data as any;

      if (data?.type === "sms-expense") {
        const groupId = await getFirstAvailableGroupId();
        if (groupId) {
          router.push(
            buildAddExpenseRoute(groupId, {
              title: data.title,
              amount: data.amount,
            }) as any
          );
        }
        return;
      }

      if (data?.groupId) {
        router.push(`/group/${data.groupId}`);
      }
    };

    handleResponse();
  }, [pendingResponse, loading, user, router]);

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === "auth";

    if (!user && !inAuthGroup) {
      router.replace("/auth/login");
    } else if (user && inAuthGroup) {
      router.replace("/(tabs)");
    }
  }, [user, loading, segments]);

  if (loading) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={scheme === "dark" ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="auth" />
          <Stack.Screen name="(tabs)" />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
