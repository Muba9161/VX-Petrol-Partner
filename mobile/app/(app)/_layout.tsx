import { Tabs } from "expo-router/js-tabs";
import { AppTabBar } from "@/features/attendant/components/AppTabBar";
import { ActiveOutletProvider } from "@/features/outlets/ActiveOutletProvider";

export default function SignedInLayout() {
  return (
    <ActiveOutletProvider>
      <Tabs tabBar={(props) => <AppTabBar {...props} />} screenOptions={{ headerShown: false }}>
        <Tabs.Screen name="index" options={{ href: null }} />
        <Tabs.Screen name="overview" />
        <Tabs.Screen name="documents" />
        <Tabs.Screen name="availability" />
        <Tabs.Screen name="checklist" />
        <Tabs.Screen name="attendance" />
        <Tabs.Screen name="more" />
        <Tabs.Screen name="outlets" options={{ href: null }} />
        <Tabs.Screen name="account" />
      </Tabs>
    </ActiveOutletProvider>
  );
}
