import { Tabs } from "expo-router/js-tabs";
import { AppTabBar } from "@/features/attendant/components/AppTabBar";
import { ActiveOutletProvider } from "@/features/outlets/ActiveOutletProvider";
import { SCREEN_TRANSITION } from "@/theme/screen-transition";
import { useReducedMotion } from "@/theme/useReducedMotion";

export default function SignedInLayout() {
  // Screens fade into each other; with reduced motion they switch straight away.
  const reduced = useReducedMotion();
  return (
    <ActiveOutletProvider>
      <Tabs tabBar={(props) => <AppTabBar {...props} />} screenOptions={{ headerShown: false, ...(reduced ? { animation: "none" } : SCREEN_TRANSITION) }}>
        <Tabs.Screen name="index" options={{ href: null }} />
        <Tabs.Screen name="overview" />
        <Tabs.Screen name="documents" />
        <Tabs.Screen name="availability" />
        {/* A tab, or a page under More when the bar is full; the tab bar decides. */}
        <Tabs.Screen name="team" />
        <Tabs.Screen name="checklist" />
        <Tabs.Screen name="attendance" />
        <Tabs.Screen name="more" />
        <Tabs.Screen name="outlets" options={{ href: null }} />
        <Tabs.Screen name="operations" options={{ href: null }} />
        <Tabs.Screen name="saarthi" options={{ href: null }} />
        <Tabs.Screen name="account" />
      </Tabs>
    </ActiveOutletProvider>
  );
}
