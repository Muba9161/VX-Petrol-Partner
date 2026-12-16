import type { BottomTabBarProps } from "expo-router/js-tabs";
import { TabBar } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { homeTab } from "@/features/auth/home-route";
import { isTabName, PARENT_TAB, TABS, visibleTabs, type TabName } from "../tabs";

/** Bottom bar: Overview for portal roles, then the attendant tabs, limited to what the role can use. */
export function AppTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { session, offerPending } = useAuth();
  const visible = visibleTabs(session);
  const current = state.routes[state.index]?.name ?? "";
  // The plain "/" route shows the role's first screen, so that tab is the highlighted one.
  const route = current === "index" ? homeTab(session) : current;
  // A page that is not a tab for this person keeps the tab it was opened from highlighted.
  const active: TabName | undefined =
    isTabName(route) && visible.includes(route) ? route : (PARENT_TAB[route] ?? (isTabName(route) ? route : undefined));
  if (offerPending || !active) return null;

  const items = state.routes.flatMap((r) =>
    isTabName(r.name) && visible.includes(r.name)
      ? [{ key: r.name, label: TABS[r.name].label(session), icon: TABS[r.name].icon, routeKey: r.key }]
      : [],
  );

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
