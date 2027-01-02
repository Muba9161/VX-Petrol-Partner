import type { MembershipRole, SystemRole } from "@/db/schema/enums";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "@/server/lib/http";
import { cacheActiveSession, getCachedSession } from "@/server/redis/session.cache";
import { findSessionByJti, findUserById, loadUserTenantContext } from "./auth.repository";
import { toSafeOrganization, toSafeMembership, toSafeUser } from "./auth.service";
import type { AuthContext, SafeOrganization } from "./auth.types";
import { readSessionCookie } from "./cookies";
import { SESSION_TTL_SECONDS, verifySessionJwt } from "./jwt";
import { extractSessionToken } from "./request-token";

export const ORG_WIDE_ROLES = new Set<MembershipRole>([
  "Owner",
  "General manager",
  "HR",
  "Accountant",
]);

export const OUTLET_ADMIN_ROLES = new Set<MembershipRole>([
  "Owner",
  "General manager",
  "Outlet manager",
]);

export async function resolveAuthContextFromToken(token: string | null): Promise<AuthContext | null> {
  if (!token) return null;
  const payload = await verifySessionJwt(token);
  if (!payload) return null;

  const cached = await getCachedSession(payload.jti).catch(() => null);
  if (cached?.status === "revoked") return null;

  if (!cached) {
    const sessionRow = await findSessionByJti(payload.jti);
    if (!sessionRow || sessionRow.revokedAt || sessionRow.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    const remaining = Math.max(
      1,
      Math.floor((sessionRow.expiresAt.getTime() - Date.now()) / 1000),
    );
    await cacheActiveSession(payload.jti, sessionRow.userId, Math.min(remaining, SESSION_TTL_SECONDS)).catch(
      () => undefined,
    );
  }

  const user = await findUserById(payload.sub);
  if (!user || user.status !== "active") return null;

  const tenant = await loadUserTenantContext(user.id);
  return {
    user: toSafeUser(user),
    sessionJti: payload.jti,
    organization: toSafeOrganization(tenant.organization),
    memberships: tenant.memberships.map(toSafeMembership),
  };
}

/** Server-component helper: reads session cookie via `next/headers`. */
export async function getServerAuthContext(): Promise<AuthContext | null> {
  const token = await readSessionCookie();
  return resolveAuthContextFromToken(token);
}

/** Route-handler guard: enforces valid active session (`401` otherwise). */
export async function requireSession(req?: Request): Promise<AuthContext> {
  const token = req ? extractSessionToken(req) : await readSessionCookie();
  const ctx = await resolveAuthContextFromToken(token);
  if (!ctx) {
    throw new UnauthorizedError("Please sign in to continue.");
  }
  return ctx;
}

/** Enforces platform-level system roles (`VORLDX_ADMIN`, `COMPLIANCE_REVIEWER`). */
export function requireSystemRole(ctx: AuthContext, allowedRoles: readonly SystemRole[]): void {
  if (!allowedRoles.includes(ctx.user.systemRole)) {
    throw new ForbiddenError("Administrator or compliance reviewer access is required.");
  }
}

/** Enforces an active tenant organization context for the authenticated user. */
export function requireOrgContext(ctx: AuthContext): SafeOrganization {
  if (!ctx.organization || ctx.organization.status !== "active") {
    throw new ForbiddenError("An active organization is required for this action.");
  }
  return ctx.organization;
}

/** Enforces that the user holds at least one matching role inside the current organization. */
export function requireOrgRole(ctx: AuthContext, allowedRoles: readonly MembershipRole[]): SafeOrganization {
  const org = requireOrgContext(ctx);
  const hasRole = ctx.memberships.some(
    (m) => m.organizationId === org.id && m.status === "active" && allowedRoles.includes(m.role),
  );
  if (!hasRole) {
    throw new ForbiddenError("Your role does not permit this action.");
  }
  return org;
}

/**
 * Enforces both tenant isolation (`outletOrgId === ctx.organization.id`) and
 * role/outlet membership scoping. Cross-tenant IDs fail with `404` so existence
 * of other tenants' resources is never disclosed.
 */
export function assertOutletAccess(
  ctx: AuthContext,
  outlet: { id: string; organizationId: string } | null,
  allowedRoles?: readonly MembershipRole[],
): void {
  const org = requireOrgContext(ctx);
  if (!outlet || outlet.organizationId !== org.id) {
    throw new NotFoundError("Outlet not found.");
  }

  const permitted = ctx.memberships.some((m) => {
    if (m.organizationId !== org.id || m.status !== "active") return false;
    if (allowedRoles && !allowedRoles.includes(m.role)) return false;
    return m.outletId === null || m.outletId === outlet.id;
  });

  if (!permitted) {
    throw new ForbiddenError("You do not have access to this outlet.");
  }
}

/** Returns null if the user has org-wide access, or the exact list of scoped outlet IDs. */
export function getPermittedOutletIds(ctx: AuthContext): string[] | null {
  const org = requireOrgContext(ctx);
  const active = ctx.memberships.filter((m) => m.organizationId === org.id && m.status === "active");
  if (active.some((m) => m.outletId === null && ORG_WIDE_ROLES.has(m.role))) {
    return null;
  }
  return active.map((m) => m.outletId).filter((id): id is string => id !== null);
}
