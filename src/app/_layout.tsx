import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
  useFonts,
} from "@expo-google-fonts/space-grotesk";
import type { Session } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "../../constants/theme";
import { reconcileActiveReminders } from "../../lib/api/reminders";
import {
  clearRecoveryState,
  isRecoveryCallbackUrl,
  markPasswordRecoveryEvent,
  processRecoveryUrl,
  useAuthRecoveryState,
} from "../../lib/authRecovery";
import { setup as setupNotifications } from "../../lib/notifications";
import { supabase } from "../../lib/supabase";

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });

  const [session, setSession] = useState<Session | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [initialLinkChecked, setInitialLinkChecked] = useState(false);
  const recovery = useAuthRecoveryState();

  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    void setupNotifications();
  }, []);

  useEffect(() => {
    let mounted = true;

    Linking.getInitialURL()
      .then(async (initialUrl) => {
        if (initialUrl && isRecoveryCallbackUrl(initialUrl)) {
          await processRecoveryUrl(initialUrl);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setInitialLinkChecked(true);
      });

    const subscription = Linking.addEventListener("url", ({ url }) => {
      if (isRecoveryCallbackUrl(url)) {
        void processRecoveryUrl(url);
      }
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!authLoaded || !session || recovery.isRecoverySession) return;
    void reconcileActiveReminders();
  }, [authLoaded, session, recovery.isRecoverySession]);

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => {
        if (!mounted) return;
        setSession(initialSession);
        setAuthLoaded(true);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthLoaded(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY") {
        markPasswordRecoveryEvent();
      } else if (event === "SIGNED_OUT") {
        clearRecoveryState();
      }
      setSession(nextSession);
      setAuthLoaded(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!fontsLoaded || !authLoaded || !initialLinkChecked) return;

    const inAuthGroup = segments[0] === "(auth)";
    const inTabsGroup = segments[0] === "(tabs)";
    const onResetPassword = inAuthGroup && segments[1] === "reset-password";
    const isRecovering =
      recovery.isRecoverySession ||
      recovery.status === "processing" ||
      recovery.status === "error";

    if (isRecovering) {
      if (!onResetPassword) {
        router.replace("/(auth)/reset-password");
      }
      return;
    }

    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (session && !inTabsGroup) {
      router.replace("/(tabs)");
    }
  }, [
    fontsLoaded,
    authLoaded,
    initialLinkChecked,
    session,
    segments,
    router,
    recovery.isRecoverySession,
    recovery.status,
  ]);

  if (!fontsLoaded || !authLoaded || !initialLinkChecked) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: "fade",
        }}
      >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </SafeAreaProvider>
  );
}
