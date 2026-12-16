import type { BottomTabBarProps } from "expo-router/js-tabs";
import { TabBar, type IconName } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { homeTab } from "@/features/auth/home-route";
import { can } from "@/features/auth/permissions";
import { canClockIn, canSeeOutlets, canSeeOverview, canUseChecklist } from "@/features/auth/screen-access";
import type { Session } from "@/features/auth/types";

interface TabDefinition {
  /** The tab's name, which may be shorter for roles with a fuller bar. */
  label: (session: Session | null) => string;
  icon: IconName;
  /** Whether the person's roles can use this tab. */
  allowed: (session: Session | null) => boolean;
}

const fixed = (label: string) => () => label;

// Short names as in the approved prototype's owner bar ("Docs", "Fuel"), so up to six tabs fit.
const TABS: Record<string, TabDefinition> = {
  overview: { label: fixed("Overview"), icon: "grid", allowed: canSeeOverview },
  documents: { label: fixed("Docs"), icon: "doc", allowed: (s) => can(s, "documents:read") },
  // Floor staff keep the full name, as in the prototype's attendant bar.
  availability: {
    label: (s) => (canSeeOverview(s) ? "Fuel" : "Availability"),
    icon: "pump",
    allowed: (s) => can(s, "availability:update"),
  },
  checklist: { label: fixed("Checklist"), icon: "checklist", allowed: canUseChecklist },
  attendance: { label: fixed("Attendance"), icon: "clock", allowed: canClockIn },
  more: { label: fixed("More"), icon: "more", allowed: canSeeOutlets },
};

/** Pages opened from a tab rather than being tabs; the bar keeps that tab highlighted. */
const PARENT_TAB: Record<string, string> = { outlets: "more" };

/** Bottom bar: Overview for portal roles, then the attendant tabs, limited to what the role can use. */
export function AppTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { session, offerPending } = useAuth();
  const current = state.routes[state.index]?.name ?? "";
  // The plain "/" route shows the role's first screen, so that tab is the highlighted one.
  const active = current === "index" ? homeTab(session) : (PARENT_TAB[current] ?? current);
  if (offerPending || !(active in TABS)) return null;

  const items = state.routes.flatMap((route) => {
    const tab = TABS[route.name];
    if (!tab || !tab.allowed(session)) return [];
    return [{ key: route.name, label: tab.label(session), icon: tab.icon, routeKey: route.key }];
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
