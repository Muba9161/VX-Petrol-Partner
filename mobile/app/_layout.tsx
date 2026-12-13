import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold } from "@expo-google-fonts/space-grotesk";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "@/components/ui";
import { AuthProvider, useAuth } from "@/features/auth/AuthProvider";
import { StartupSplash } from "@/features/auth/StartupSplash";
import { createQueryClient } from "@/query-client";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";

/** Each screen is only reachable in the sign-in state it belongs to. */
function RootNavigator() {
  const { colors } = useTheme();
  const { status } = useAuth();
  const queryClient = useQueryClient();

  // Nothing from one person's session may be shown to the next.
  useEffect(() => {
    if (status === "signedOut" || status === "locked") queryClient.clear();
  }, [status, queryClient]);

  return (
    <>
      <StatusBar style={colors.scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Protected guard={status === "booting"}>
          <Stack.Screen name="boot" />
        </Stack.Protected>
        <Stack.Protected guard={status === "offline"}>
          <Stack.Screen name="offline" />
        </Stack.Protected>
        <Stack.Protected guard={status === "locked"}>
          <Stack.Screen name="unlock" />
        </Stack.Protected>
        <Stack.Protected guard={status === "signedOut"}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={status === "signedIn"}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
  });

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <RootNavigator />
              <StartupSplash />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
