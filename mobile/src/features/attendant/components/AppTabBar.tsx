import type { BottomTabBarProps } from "expo-router/js-tabs";
import { TabBar, type IconName } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { homeTab } from "@/features/auth/home-route";
import { can } from "@/features/auth/permissions";
import { canSeeOverview } from "@/features/auth/screen-access";
import type { Session } from "@/features/auth/types";

interface TabDefinition {
  label: string;
  icon: IconName;
  /** Whether the person's roles can use this tab. */
  allowed: (session: Session | null) => boolean;
}

const TABS: Record<string, TabDefinition> = {
  overview: { label: "Overview", icon: "grid", allowed: canSeeOverview },
  // "Docs", as in the approved prototype's owner bar, so five tabs fit on a phone.
  documents: { label: "Docs", icon: "doc", allowed: (s) => can(s, "documents:read") },
  availability: { label: "Availability", icon: "pump", allowed: (s) => can(s, "availability:update") },
  checklist: { label: "Checklist", icon: "checklist", allowed: (s) => can(s, "checklists:read") },
  attendance: { label: "Attendance", icon: "clock", allowed: (s) => can(s, "attendance:self") },
};

/** Bottom bar: Overview for portal roles, then the attendant tabs, limited to what the role can use. */
export function AppTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { session, offerPending } = useAuth();
  const current = state.routes[state.index]?.name ?? "";
  // The plain "/" route shows the role's first screen, so that tab is the highlighted one.
  const active = current === "index" ? homeTab(session) : current;
  if (offerPending || !(active in TABS)) return null;

  const items = state.routes.flatMap((route) => {
    const tab = TABS[route.name];
    if (!tab || !tab.allowed(session)) return [];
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
