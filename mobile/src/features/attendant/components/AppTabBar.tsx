import type { BottomTabBarProps } from "expo-router/js-tabs";
import { TabBar, type IconName } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { homeTab } from "@/features/auth/home-route";
import { can, type MobilePermission } from "@/features/auth/permissions";

interface TabDefinition {
  label: string;
  icon: IconName;
  /** The role permission needed to see this tab. */
  permission: MobilePermission;
}

const TABS: Record<string, TabDefinition> = {
  availability: { label: "Availability", icon: "pump", permission: "availability:update" },
  checklist: { label: "Checklist", icon: "checklist", permission: "checklists:read" },
  attendance: { label: "Attendance", icon: "clock", permission: "attendance:self" },
};

/** The web app's attendant bar: Availability, Checklist and Attendance, limited to what the role can use. */
export function AppTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { session, offerPending } = useAuth();
  const current = state.routes[state.index]?.name ?? "";
  // The plain "/" route shows the role's first screen, so that tab is the highlighted one.
  const active = current === "index" ? homeTab(session) : current;
  if (offerPending || !(active in TABS)) return null;

  const items = state.routes.flatMap((route) => {
    const tab = TABS[route.name];
    if (!tab || !can(session, tab.permission)) return [];
    return [{ key: route.name, label: tab.label, icon: tab.icon, routeKey: route.key }];
  });

  // A bar with a single tab has nothing to switch between.
  if (items.length < 2) return null;

  return (
    <TabBar
      items={items}
      active={active}
      onChange={(name) => {
        const target = items.find((item) => item.key === name);
        if (target) navigateToTab(target.routeKey);
      }}
    />
  );
}
