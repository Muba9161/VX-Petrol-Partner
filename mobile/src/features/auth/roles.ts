/** Same roles and order as the web app's membership roles. */
export const MEMBERSHIP_ROLES = [
  "Owner",
  "General manager",
  "Outlet manager",
  "Supervisor",
  "Fuel attendant",
  "HR",
  "Accountant",
] as const;

export type MembershipRole = (typeof MEMBERSHIP_ROLES)[number];

export const SYSTEM_ROLES = ["USER", "VORLDX_ADMIN", "COMPLIANCE_REVIEWER"] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

interface RoleSource {
  user: { systemRole: SystemRole };
  memberships: readonly { role: MembershipRole; status: "invited" | "active" | "deactivated" }[];
}

const SYSTEM_ROLE_LABEL: Record<Exclude<SystemRole, "USER">, string> = {
  VORLDX_ADMIN: "VorldX admin",
  COMPLIANCE_REVIEWER: "Compliance reviewer",
};

/** The labels shown for the person's roles: platform role first, then active outlet roles. */
export function roleLabels({ user, memberships }: RoleSource): string[] {
  const labels: string[] = [];
  if (user.systemRole !== "USER") labels.push(SYSTEM_ROLE_LABEL[user.systemRole]);

  const active = new Set(memberships.filter((m) => m.status === "active").map((m) => m.role));
  for (const role of MEMBERSHIP_ROLES) {
    if (active.has(role)) labels.push(role);
  }
  return labels;
}
