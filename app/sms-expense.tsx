import CoinDropLoader from "@/components/CoinDropLoader";
import { buildAddExpenseRoute, getFirstAvailableGroupId } from "@/sms/ExpenseNavigation";
import { markNotificationClicked } from "@/sms/NotificationStore";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";

// Landing point for the deep link the native SMS-detection notification
// opens (modules/sms-receiver/.../SmsPaymentReceiver.kt), rather than
// expo-notifications' JS response API — that native code runs even when the
// app process is fully dead, so it can't depend on a JS listener.
//
// By the time this screen mounts, expo-router has already guaranteed the
// root layout's own auth gating (app/_layout.tsx's `if (loading) return
// null`) has resolved, so it's safe to resolve "first available group"
// immediately without the auth-readiness race the old approach had.
export default function SmsExpenseRedirect() {
  const { title, amount, notificationId } = useLocalSearchParams<{
    title?: string;
    amount?: string;
    notificationId?: string;
  }>();
  const router = useRouter();

  useEffect(() => {
    console.log("[sms-expense] mounted, params:", JSON.stringify({ title, amount, notificationId }));
    if (notificationId) markNotificationClicked(String(notificationId));

    const redirect = async () => {
      const groupId = await getFirstAvailableGroupId();
      console.log("[sms-expense] groupId:", groupId);

      if (groupId) {
        const route = buildAddExpenseRoute(groupId, {
          title: title ? String(title) : "",
          amount: amount ? Number(amount) : 0,
          notificationId: notificationId ? String(notificationId) : undefined,
        });
        console.log("[sms-expense] replacing with:", route);
        router.replace(route as any);
      } else {
        router.replace("/(tabs)");
      }
    };

    redirect();
  }, [title, amount, notificationId, router]);

  return <CoinDropLoader />;
}
