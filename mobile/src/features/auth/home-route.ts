import { can } from "./permissions";
import { canClockIn, canSeeOverview, canUseChecklist } from "./screen-access";
import type { Session } from "./types";

export type HomeTab = "overview" | "availability" | "checklist" | "attendance" | "account";

/**
 * The first screen a role can use. Like the web app, owners, managers, supervisors, HR and the
 * accountant start on the Overview; fuel attendants start on availability.
 */
export function homeTab(session: Session | null): HomeTab {
  if (canSeeOverview(session)) return "overview";
  if (can(session, "availability:update")) return "availability";
  if (canUseChecklist(session)) return "checklist";
  if (canClockIn(session)) return "attendance";
  return "account";
}
