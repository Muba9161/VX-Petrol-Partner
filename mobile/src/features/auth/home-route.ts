import { can } from "./permissions";
import type { Session } from "./types";

export type HomeTab = "availability" | "checklist" | "attendance" | "account";

/** The first screen a role can use: floor staff start on availability, HR on attendance. */
export function homeTab(session: Session | null): HomeTab {
  if (can(session, "availability:update")) return "availability";
  if (can(session, "checklists:read")) return "checklist";
  if (can(session, "attendance:self")) return "attendance";
  return "account";
}
