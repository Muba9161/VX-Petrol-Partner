import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MembershipRole, MembershipStatus } from "@/db/schema/enums";
import type { AuthContext } from "@/server/auth/auth.types";
import { ConflictError, ForbiddenError } from "@/server/lib/http";
import { insertStaffInvite, updateMembershipById } from "@/server/team/team.repository";
import { inviteStaffMember, updateTeamMembership } from "@/server/team/team.service";

interface MembershipRow {
  id: string;
  organizationId: string;
  userId: string;
  outletId: string | null;
  role: MembershipRole;
  status: MembershipStatus;
  createdAt: Date;
  updatedAt: Date;
}

const ORG_ID = "org-1";
const OUTLET_1 = "outlet-1";
const OUTLET_2 = "outlet-2";
const store = { memberships: [] as MembershipRow[] };

vi.mock("@/server/audit/audit.service", () => ({
  recordAudit: vi.fn(async () => undefined),
}));

vi.mock("@/server/outlets/outlet.repository", () => ({
  findOutletById: vi.fn(async (id: string) =>
    [OUTLET_1, OUTLET_2].includes(id) ? { id, organizationId: ORG_ID } : null,
  ),
}));

vi.mock("@/server/team/team.repository", () => ({
  findMembershipById: vi.fn(async (id: string) => store.memberships.find((m) => m.id === id) ?? null),
  countActiveOwnersInOrg: vi.fn(
    async (orgId: string) =>
      store.memberships.filter(
        (m) => m.organizationId === orgId && m.role === "Owner" && m.status === "active",
      ).length,
  ),
  updateMembershipById: vi.fn(
    async (orgId: string, id: string, patch: { role?: MembershipRole; status?: MembershipStatus }) => {
      const row = store.memberships.find((m) => m.id === id && m.organizationId === orgId);
      if (!row) return null;
      Object.assign(row, patch);
      return row;
    },
  ),
  findActiveMembershipByMobileInOrg: vi.fn(async () => null),
  insertStaffInvite: vi.fn(async (params: Record<string, unknown>) => ({
    id: "invite-1",
    ...params,
    acceptedAt: null,
    createdAt: new Date(),
  })),
}));

function membership(
  id: string,
  userId: string,
  role: MembershipRole,
  outletId: string | null,
): MembershipRow {
  const now = new Date();
  return { id, organizationId: ORG_ID, userId, outletId, role, status: "active", createdAt: now, updatedAt: now };
}

/** Builds the session context of the user who holds the given memberships. */
function ctxFor(userId: string): AuthContext {
  return {
    user: {
      id: userId,
      name: "Test User",
      email: null,
      mobile: "+919811011223",
      systemRole: "USER",
      emailVerifiedAt: null,
      mobileVerifiedAt: null,
      status: "active",
    },
    sessionJti: `jti-${userId}`,
    organization: {
      id: ORG_ID,
      ownerUserId: "user-owner",
      name: "Org One",
      status: "active",
      foundingOfferClaimed: false,
    },
    memberships: store.memberships
      .filter((m) => m.userId === userId)
      .map(({ id, organizationId, outletId, role, status }) => ({
        id,
        organizationId,
        userId,
        outletId,
        role,
        status,
      })),
  };
}

const meta = { ipAddress: null };

beforeEach(() => {
  store.memberships = [
    membership("m-owner", "user-owner", "Owner", null),
    membership("m-hr", "user-hr", "HR", null),
    membership("m-acc", "user-acc", "Accountant", null),
    membership("m-om", "user-om", "Outlet manager", OUTLET_1),
    membership("m-fa", "user-fa", "Fuel attendant", OUTLET_1),
    membership("m-fa2", "user-fa2", "Fuel attendant", OUTLET_2),
    membership("m-hr-outlet", "user-hr-outlet", "HR", OUTLET_1),
  ];
});

describe("updateTeamMembership authority", () => {
  it("stops a non-owner from changing their own role or status", async () => {
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-om", { role: "HR" }, meta),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-om", { role: "Supervisor" }, meta),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      updateTeamMembership(ctxFor("user-hr"), "m-hr", { status: "deactivated" }, meta),
    ).rejects.toThrow(ForbiddenError);
    expect(updateMembershipById).not.toHaveBeenCalled();
  });

  it("limits a non-owner to the roles they may invite", async () => {
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-fa", { role: "HR" }, meta),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-fa", { role: "Outlet manager" }, meta),
    ).rejects.toThrow(ForbiddenError);
    expect(updateMembershipById).not.toHaveBeenCalled();
  });

  it("stops an outlet-scoped manager from touching org-wide members", async () => {
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-hr", { status: "deactivated" }, meta),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-acc", { role: "Supervisor" }, meta),
    ).rejects.toThrow(ForbiddenError);
    // An outlet-scoped HR holds team:manage too, but only for its own outlet.
    await expect(
      updateTeamMembership(ctxFor("user-hr-outlet"), "m-acc", { status: "deactivated" }, meta),
    ).rejects.toThrow(ForbiddenError);
    expect(updateMembershipById).not.toHaveBeenCalled();
  });

  it("still lets an outlet manager manage invitable roles at their own outlet only", async () => {
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-fa", { role: "Supervisor" }, meta),
    ).resolves.toMatchObject({ id: "m-fa", role: "Supervisor" });
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-fa", { status: "deactivated" }, meta),
    ).resolves.toMatchObject({ id: "m-fa", status: "deactivated" });
    await expect(
      updateTeamMembership(ctxFor("user-om"), "m-fa2", { status: "deactivated" }, meta),
    ).rejects.toThrow(ForbiddenError);
  });

  it("still lets org-wide HR manage org-wide and outlet members", async () => {
    await expect(
      updateTeamMembership(ctxFor("user-hr"), "m-acc", { status: "deactivated" }, meta),
    ).resolves.toMatchObject({ id: "m-acc", status: "deactivated" });
    await expect(
      updateTeamMembership(ctxFor("user-hr"), "m-fa", { role: "Supervisor" }, meta),
    ).resolves.toMatchObject({ id: "m-fa", role: "Supervisor" });
  });

  it("keeps owner behaviour, including the sole-owner guard", async () => {
    await expect(
      updateTeamMembership(ctxFor("user-owner"), "m-hr", { role: "General manager" }, meta),
    ).resolves.toMatchObject({ id: "m-hr", role: "General manager" });
    await expect(
      updateTeamMembership(ctxFor("user-owner"), "m-owner", { role: "Accountant" }, meta),
    ).rejects.toThrow(ConflictError);
  });
});

describe("inviteStaffMember authority", () => {
  const accountantInvite = { name: "Neha S.", mobile: "9811055555", role: "Accountant" as const };

  it("stops an outlet-scoped team manager from inviting an org-wide member", async () => {
    await expect(
      inviteStaffMember(ctxFor("user-hr-outlet"), { ...accountantInvite, outletId: null }, meta),
    ).rejects.toThrow(ForbiddenError);
    expect(insertStaffInvite).not.toHaveBeenCalled();
  });

  it("still lets org-wide and outlet-scoped managers invite within their scope", async () => {
    await expect(
      inviteStaffMember(ctxFor("user-hr"), { ...accountantInvite, outletId: null }, meta),
    ).resolves.toMatchObject({ invite: { role: "Accountant", outletId: null } });
    await expect(
      inviteStaffMember(ctxFor("user-hr-outlet"), { ...accountantInvite, outletId: OUTLET_1 }, meta),
    ).resolves.toMatchObject({ invite: { role: "Accountant", outletId: OUTLET_1 } });
    await expect(
      inviteStaffMember(ctxFor("user-hr-outlet"), { ...accountantInvite, outletId: OUTLET_2 }, meta),
    ).rejects.toThrow(ForbiddenError);
  });
});
