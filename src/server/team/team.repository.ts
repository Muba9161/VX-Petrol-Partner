import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { outletMemberships, outlets, staffInvites, users } from "@/db/schema";
import type { MembershipRole, MembershipStatus } from "@/db/schema/enums";

export async function listTeamMemberships(
  organizationId: string,
  permittedOutletIds: string[] | null,
) {
  const db = getDb();
  const scopeFilter =
    permittedOutletIds !== null
      ? permittedOutletIds.length > 0
        ? inArray(outletMemberships.outletId, permittedOutletIds)
        : sql`false`
      : undefined;

  return db
    .select({
      membership: outletMemberships,
      userName: users.name,
      userMobile: users.mobile,
      userEmail: users.email,
      outletLabel: outlets.label,
    })
    .from(outletMemberships)
    .innerJoin(users, eq(outletMemberships.userId, users.id))
    .leftJoin(outlets, eq(outletMemberships.outletId, outlets.id))
    .where(and(eq(outletMemberships.organizationId, organizationId), scopeFilter))
    .orderBy(desc(outletMemberships.createdAt));
}

export async function listPendingStaffInvites(
  organizationId: string,
  permittedOutletIds: string[] | null,
) {
  const db = getDb();
  const scopeFilter =
    permittedOutletIds !== null
      ? permittedOutletIds.length > 0
        ? inArray(staffInvites.outletId, permittedOutletIds)
        : sql`false`
      : undefined;

  return db
    .select({
      invite: staffInvites,
      outletLabel: outlets.label,
    })
    .from(staffInvites)
    .leftJoin(outlets, eq(staffInvites.outletId, outlets.id))
    .where(
      and(
        eq(staffInvites.organizationId, organizationId),
        isNull(staffInvites.acceptedAt),
        scopeFilter,
      ),
    )
    .orderBy(desc(staffInvites.createdAt));
}

export async function findActiveMembershipByMobileInOrg(
  organizationId: string,
  mobile: string,
) {
  const db = getDb();
  const [row] = await db
    .select({ membership: outletMemberships })
    .from(outletMemberships)
    .innerJoin(users, eq(outletMemberships.userId, users.id))
    .where(
      and(
        eq(outletMemberships.organizationId, organizationId),
        eq(users.mobile, mobile),
        eq(outletMemberships.status, "active"),
      ),
    )
    .limit(1);
  return row?.membership ?? null;
}

export async function insertStaffInvite(params: {
  organizationId: string;
  outletId: string | null;
  name: string;
  mobile: string;
  role: MembershipRole;
  tokenHash: string;
  invitedByUserId: string;
  expiresAt: Date;
}) {
  const db = getDb();
  const [row] = await db.insert(staffInvites).values(params).returning();
  return row!;
}

export async function findMembershipById(membershipId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(outletMemberships)
    .where(eq(outletMemberships.id, membershipId))
    .limit(1);
  return row ?? null;
}

export async function countActiveOwnersInOrg(organizationId: string): Promise<number> {
  const db = getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(outletMemberships)
    .where(
      and(
        eq(outletMemberships.organizationId, organizationId),
        eq(outletMemberships.role, "Owner"),
        eq(outletMemberships.status, "active"),
      ),
    );
  return row?.count ?? 0;
}

export async function updateMembershipById(
  organizationId: string,
  membershipId: string,
  patch: Partial<{ role: MembershipRole; status: MembershipStatus }>,
) {
  const db = getDb();
  const [row] = await db
    .update(outletMemberships)
    .set({ ...patch, updatedAt: new Date() })
    .where(
      and(
        eq(outletMemberships.id, membershipId),
        eq(outletMemberships.organizationId, organizationId),
      ),
    )
    .returning();
  return row ?? null;
}
