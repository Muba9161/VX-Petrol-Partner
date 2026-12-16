import type { IconName } from "@/components/ui";
import { can } from "@/features/auth/permissions";
import {
  canClockIn,
  canSeeOutlets,
  canSeeOverview,
  canSeeTeam,
  canUseChecklist,
} from "@/features/auth/screen-access";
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
// The order is the bar's order.
export const TABS = {
  overview: { label: fixed("Overview"), icon: "grid", allowed: canSeeOverview },
  documents: { label: fixed("Docs"), icon: "doc", allowed: (s) => can(s, "documents:read") },
  // Floor staff keep the full name, as in the prototype's attendant bar.
  availability: {
    label: (s) => (canSeeOverview(s) ? "Fuel" : "Availability"),
    icon: "pump",
    allowed: (s) => can(s, "availability:update"),
  },
  team: { label: fixed("Team"), icon: "users", allowed: canSeeTeam },
  checklist: { label: fixed("Checklist"), icon: "checklist", allowed: canUseChecklist },
  attendance: { label: fixed("Attendance"), icon: "clock", allowed: canClockIn },
  more: { label: fixed("More"), icon: "more", allowed: canSeeOutlets },
} satisfies Record<string, TabDefinition>;

export type TabName = keyof typeof TABS;

/** The most tabs that fit on a phone. */
export const MAX_TABS = 6;

/** Pages opened from a tab rather than being tabs; the bar keeps that tab highlighted. */
export const PARENT_TAB: Partial<Record<string, TabName>> = { outlets: "more", team: "more", operations: "more", saarthi: "more" };

export function isTabName(name: string): name is TabName {
  return name in TABS;
}

/**
 * The tabs in the person's bar, in order. When they do not all fit (an outlet manager also has the
 * shift tabs), Team moves under More, as Sir decided.
 */
export function visibleTabs(session: Session | null): TabName[] {
  const names = (Object.keys(TABS) as TabName[]).filter((name) => TABS[name].allowed(session));
  return names.length > MAX_TABS ? names.filter((name) => name !== "team") : names;
}

/** True when Team is a tab; otherwise it is opened from More. */
export function teamIsTab(session: Session | null): boolean {
  return visibleTabs(session).includes("team");
}
