import { MOBILE_ERROR, MOBILE_RE, type FieldErrors } from "@/lib/validation";
import type { TeamMember } from "@/types/domain";

export type InviteErrors = FieldErrors<"name" | "mobile">;

/** Rules for inviting staff. A mobile number can belong to only one team member. */
export function validateInvite(value: (name: string) => string, team: TeamMember[]): InviteErrors {
  const errors: InviteErrors = {};
  const mobile = value("mobile");
  if (value("name").length < 2) errors.name = "Enter the person's name.";
  if (!MOBILE_RE.test(mobile)) errors.mobile = MOBILE_ERROR;
  else if (team.some((m) => m.mobile === mobile)) errors.mobile = "This mobile number is already on your team.";
  return errors;
}
