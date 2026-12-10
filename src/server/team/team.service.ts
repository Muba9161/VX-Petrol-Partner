import type { MembershipRole } from "@/db/schema/enums";
import { recordAudit } from "@/server/audit/audit.service";
import type { AuthContext } from "@/server/auth/auth.types";
import { getPermittedOutletIds, ORG_WIDE_ROLES } from "@/server/auth/guards";
import {
  assertOrgWidePermission,
  assertOutletPermission,
  getInvitableRolesForCaller,
  requireOrgPermission,
} from "@/server/auth/permissions";
import { getAppUrl } from "@/server/config/env";
import { generateInviteToken, normalizeIndianMobile } from "@/server/lib/crypto";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/lib/http";
import { findOutletById } from "@/server/outlets/outlet.repository";
import {
  countActiveOwnersInOrg,
  findActiveMembershipByMobileInOrg,
  findMembershipById,
  insertStaffInvite,
  listPendingStaffInvites,
  listTeamMemberships,
  updateMembershipById,
} from "./team.repository";
import type { InviteStaffInput, UpdateMembershipInput } from "./team.validation";

export async function listTeam(ctx: AuthContext) {
  const org = requireOrgPermission(ctx, "team:read");
  const permittedOutlets = getPermittedOutletIds(ctx);

  const [memberships, pendingInvites] = await Promise.all([
    listTeamMemberships(org.id, permittedOutlets),
    listPendingStaffInvites(org.id, permittedOutlets),
  ]);

  return {
    members: memberships.map((m) => ({
      id: m.membership.id,
      userId: m.membership.userId,
      name: m.userName,
      mobile: m.userMobile,
      email: m.userEmail,
      role: m.membership.role,
      status: m.membership.status,
      outletId: m.membership.outletId,
      outletLabel: m.outletLabel ?? "All outlets",
      createdAt: m.membership.createdAt.toISOString(),
    })),
    pendingInvites: pendingInvites.map((p) => ({
      id: p.invite.id,
      name: p.invite.name,
      mobile: p.invite.mobile,
      role: p.invite.role,
      outletId: p.invite.outletId,
      outletLabel: p.outletLabel ?? "All outlets",
      expiresAt: p.invite.expiresAt.toISOString(),
      createdAt: p.invite.createdAt.toISOString(),
    })),
    invitableRoles: getInvitableRolesForCaller(ctx),
  };
}

export async function inviteStaffMember(
  ctx: AuthContext,
  input: InviteStaffInput,
  meta: { ipAddress: string | null },
) {
  const org = requireOrgPermission(ctx, "team:invite");
  const allowedRoles = getInvitableRolesForCaller(ctx);
  if (!allowedRoles.includes(input.role)) {
    throw new ForbiddenError(`Your role cannot invite a ${input.role}.`);
  }

  const isOrgWideTarget = ORG_WIDE_ROLES.has(input.role);
  const targetOutletId = input.outletId ?? null;

  if (!isOrgWideTarget && !targetOutletId) {
    throw new ValidationError("Select an outlet for this role.", {
      outletId: "Select an outlet for this role.",
    });
  }

  if (targetOutletId) {
    const outlet = await findOutletById(targetOutletId);
    assertOutletPermission(ctx, outlet, "team:invite");
  } else {
    assertOrgWidePermission(ctx, "team:invite");
  }

  const mobile = normalizeIndianMobile(input.mobile);
  const existingMember = await findActiveMembershipByMobileInOrg(org.id, mobile);
  if (existingMember) {
    throw new ConflictError("This mobile number is already active in your organization.", {
      mobile: "This mobile number is already on your team.",
    });
  }

  const { rawToken, tokenHash } = generateInviteToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const invite = await insertStaffInvite({
    organizationId: org.id,
    outletId: targetOutletId,
    name: input.name,
    mobile,
    role: input.role,
    tokenHash,
    invitedByUserId: ctx.user.id,
    expiresAt,
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "team.invite",
    resourceType: "staff_invite",
    resourceId: invite.id,
    metadata: { role: invite.role, outletId: invite.outletId },
    ipAddress: meta.ipAddress,
  });

  return {
    invite: {
      id: invite.id,
      name: invite.name,
      mobile: invite.mobile,
      role: invite.role,
      outletId: invite.outletId,
      expiresAt: invite.expiresAt.toISOString(),
    },
    inviteUrl: `${getAppUrl()}/invite/${rawToken}`,
  };
}

function callerIsOwner(ctx: AuthContext, orgId: string): boolean {
  return ctx.memberships.some(
    (m) => m.organizationId === orgId && m.status === "active" && m.role === "Owner",
  );
}

const RESTRICTED_TARGET_ROLES = new Set<MembershipRole>(["Owner", "General manager"]);

export async function updateTeamMembership(
  ctx: AuthContext,
  membershipId: string,
  input: UpdateMembershipInput,
  meta: { ipAddress: string | null },
) {
  const org = requireOrgPermission(ctx, "team:manage");
  const target = await findMembershipById(membershipId);
  if (!target || target.organizationId !== org.id) {
    throw new NotFoundError("Team membership not found.");
  }

  if (target.outletId) {
    assertOutletPermission(ctx, { id: target.outletId, organizationId: org.id }, "team:manage");
  } else {
    assertOrgWidePermission(ctx, "team:manage");
  }

  const isOwner = callerIsOwner(ctx, org.id);
  if (!isOwner) {
    if (target.userId === ctx.user.id) {
      throw new ForbiddenError("You cannot change your own role or access.");
    }
    if (
      RESTRICTED_TARGET_ROLES.has(target.role) ||
      (input.role && RESTRICTED_TARGET_ROLES.has(input.role))
    ) {
      throw new ForbiddenError("Only the organization owner can assign or modify Owner or General manager roles.");
    }
    if (input.role && !getInvitableRolesForCaller(ctx).includes(input.role)) {
      throw new ForbiddenError(`Your role cannot assign the ${input.role} role.`);
    }
  }

  if (
    target.role === "Owner" &&
    target.status === "active" &&
    ((input.role && input.role !== "Owner") || input.status === "deactivated")
  ) {
    const activeOwners = await countActiveOwnersInOrg(org.id);
    if (activeOwners <= 1) {
      throw new ConflictError("The sole active owner cannot be demoted or deactivated.");
    }
  }

  const updated = await updateMembershipById(org.id, membershipId, input);
  if (!updated) {
    throw new NotFoundError("Team membership not found.");
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "team.membership.update",
    resourceType: "outlet_membership",
    resourceId: updated.id,
    metadata: { role: updated.role, status: updated.status },
    ipAddress: meta.ipAddress,
  });

  return {
    id: updated.id,
    userId: updated.userId,
    role: updated.role,
    status: updated.status,
    outletId: updated.outletId,
  };
}
