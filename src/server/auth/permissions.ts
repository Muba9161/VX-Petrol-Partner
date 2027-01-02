import type { MembershipRole } from "@/db/schema/enums";
import { ForbiddenError, NotFoundError } from "@/server/lib/http";
import type { AuthContext, SafeOrganization } from "./auth.types";
import { requireOrgContext } from "./guards";

export type Permission =
  | "org:manage"
  | "billing:read"
  | "billing:manage"
  | "entities:read"
  | "entities:write"
  | "outlets:read"
  | "outlets:write"
  | "documents:read"
  | "documents:upload"
  | "team:read"
  | "team:invite"
  | "team:manage"
  | "shifts:read"
  | "shifts:write"
  | "attendance:self"
  | "attendance:read_all"
  | "leave:request_self"
  | "leave:review"
  | "checklists:read"
  | "checklists:submit"
  | "equipment:read"
  | "equipment:write"
  | "tickets:read"
  | "tickets:create"
  | "tickets:update"
  | "availability:update";

export const ROLE_PERMISSIONS: Record<MembershipRole, ReadonlySet<Permission>> = {
  Owner: new Set<Permission>([
    "org:manage",
    "billing:read",
    "billing:manage",
    "entities:read",
    "entities:write",
    "outlets:read",
    "outlets:write",
    "documents:read",
    "documents:upload",
    "team:read",
    "team:invite",
    "team:manage",
    "shifts:read",
    "shifts:write",
    "attendance:self",
    "attendance:read_all",
    "leave:request_self",
    "leave:review",
    "checklists:read",
    "checklists:submit",
    "equipment:read",
    "equipment:write",
    "tickets:read",
    "tickets:create",
    "tickets:update",
    "availability:update",
  ]),
  "General manager": new Set<Permission>([
    "billing:read",
    "entities:read",
    "entities:write",
    "outlets:read",
    "outlets:write",
    "documents:read",
    "documents:upload",
    "team:read",
    "team:invite",
    "team:manage",
    "shifts:read",
    "shifts:write",
    "attendance:self",
    "attendance:read_all",
    "leave:request_self",
    "leave:review",
    "checklists:read",
    "checklists:submit",
    "equipment:read",
    "equipment:write",
    "tickets:read",
    "tickets:create",
    "tickets:update",
    "availability:update",
  ]),
  "Outlet manager": new Set<Permission>([
    "outlets:read",
    "outlets:write",
    "documents:read",
    "documents:upload",
    "team:read",
    "team:invite",
    "team:manage",
    "shifts:read",
    "shifts:write",
    "attendance:self",
    "attendance:read_all",
    "leave:request_self",
    "leave:review",
    "checklists:read",
    "checklists:submit",
    "equipment:read",
    "equipment:write",
    "tickets:read",
    "tickets:create",
    "tickets:update",
    "availability:update",
  ]),
  Supervisor: new Set<Permission>([
    "outlets:read",
    "shifts:read",
    "shifts:write",
    "attendance:self",
    "attendance:read_all",
    "leave:request_self",
    "checklists:read",
    "checklists:submit",
    "equipment:read",
    "equipment:write",
    "tickets:read",
    "tickets:create",
    "tickets:update",
    "availability:update",
  ]),
  "Fuel attendant": new Set<Permission>([
    "outlets:read",
    "shifts:read",
    "attendance:self",
    "leave:request_self",
    "checklists:read",
    "checklists:submit",
    "equipment:read",
    "tickets:read",
    "tickets:create",
    "availability:update",
  ]),
  HR: new Set<Permission>([
    "outlets:read",
    "team:read",
    "team:invite",
    "team:manage",
    "shifts:read",
    "shifts:write",
    "attendance:self",
    "attendance:read_all",
    "leave:request_self",
    "leave:review",
  ]),
  Accountant: new Set<Permission>([
    "outlets:read",
    "entities:read",
    "billing:read",
  ]),
};

export function roleHasPermission(role: MembershipRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function hasOrgPermission(ctx: AuthContext, permission: Permission): boolean {
  if (!ctx.organization || ctx.organization.status !== "active") return false;
  return ctx.memberships.some(
    (m) =>
      m.organizationId === ctx.organization!.id &&
      m.status === "active" &&
      roleHasPermission(m.role, permission),
  );
}

export function requireOrgPermission(ctx: AuthContext, permission: Permission): SafeOrganization {
  const org = requireOrgContext(ctx);
  if (!hasOrgPermission(ctx, permission)) {
    throw new ForbiddenError("Your role does not permit this action.");
  }
  return org;
}

export function hasOutletPermission(
  ctx: AuthContext,
  outletId: string,
  permission: Permission,
): boolean {
  if (!ctx.organization || ctx.organization.status !== "active") return false;
  return ctx.memberships.some(
    (m) =>
      m.organizationId === ctx.organization!.id &&
      m.status === "active" &&
      (m.outletId === null || m.outletId === outletId) &&
      roleHasPermission(m.role, permission),
  );
}

export function assertOutletPermission(
  ctx: AuthContext,
  outlet: { id: string; organizationId: string } | null,
  permission: Permission,
): SafeOrganization {
  const org = requireOrgContext(ctx);
  if (!outlet || outlet.organizationId !== org.id) {
    throw new NotFoundError("Outlet not found.");
  }
  if (!hasOutletPermission(ctx, outlet.id, permission)) {
    throw new ForbiddenError("You do not have permission for this outlet action.");
  }
  return org;
}

/**
 * Requires `permission` from an org-wide membership (one not scoped to an outlet). Use it for
 * resources that span every outlet, which outlet-scoped roles must not touch.
 */
export function assertOrgWidePermission(
  ctx: AuthContext,
  permission: Permission,
): SafeOrganization {
  const org = requireOrgContext(ctx);
  const granted = ctx.memberships.some(
    (m) =>
      m.organizationId === org.id &&
      m.status === "active" &&
      m.outletId === null &&
      roleHasPermission(m.role, permission),
  );
  if (!granted) {
    throw new ForbiddenError("This action needs organization-wide access.");
  }
  return org;
}

export function getInvitableRolesForCaller(ctx: AuthContext): MembershipRole[] {
  const org = requireOrgContext(ctx);
  const roles = ctx.memberships
    .filter((m) => m.organizationId === org.id && m.status === "active")
    .map((m) => m.role);

  if (roles.includes("Owner")) {
    return ["General manager", "Outlet manager", "Supervisor", "Fuel attendant", "HR", "Accountant"];
  }
  if (roles.includes("General manager") || roles.includes("HR")) {
    return ["Outlet manager", "Supervisor", "Fuel attendant", "HR", "Accountant"];
  }
  if (roles.includes("Outlet manager")) {
    return ["Supervisor", "Fuel attendant"];
  }
  return [];
}
