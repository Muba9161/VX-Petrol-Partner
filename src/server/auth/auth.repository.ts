import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb, type DbTransaction } from "@/db";
import {
  organizations,
  outletMemberships,
  outlets,
  sessions,
  staffInvites,
  users,
} from "@/db/schema";
import type { MembershipRole } from "@/db/schema/enums";
import type { InviteAcceptAccount } from "./auth.types";

export async function findUserByEmail(email: string) {
  const db = getDb();
  const [row] = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  return row ?? null;
}

export async function findUserByMobile(mobile: string) {
  const db = getDb();
  const [row] = await db.select().from(users).where(eq(users.mobile, mobile)).limit(1);
  return row ?? null;
}

export async function findUserById(id: string) {
  const db = getDb();
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row ?? null;
}

export async function createOwnerAccountTx(params: {
  name: string;
  email: string;
  mobile: string;
  passwordHash: string;
  organizationName: string;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        name: params.name,
        email: params.email.toLowerCase(),
        mobile: params.mobile,
        passwordHash: params.passwordHash,
        systemRole: "USER",
        status: "active",
      })
      .returning();

    const [org] = await tx
      .insert(organizations)
      .values({
        ownerUserId: user!.id,
        name: params.organizationName,
        status: "active",
        foundingOfferClaimed: false,
      })
      .returning();

    const [membership] = await tx
      .insert(outletMemberships)
      .values({
        organizationId: org!.id,
        userId: user!.id,
        outletId: null,
        role: "Owner",
        status: "active",
      })
      .returning();

    return { user: user!, organization: org!, membership: membership! };
  });
}

export async function insertSession(
  params: {
    userId: string;
    tokenJti: string;
    expiresAt: Date;
    userAgent: string | null;
    ipAddress: string | null;
  },
  tx?: DbTransaction,
) {
  const executor = tx ?? getDb();
  const [row] = await executor
    .insert(sessions)
    .values({
      userId: params.userId,
      tokenJti: params.tokenJti,
      expiresAt: params.expiresAt,
      userAgent: params.userAgent,
      ipAddress: params.ipAddress,
    })
    .returning();
  return row!;
}

export async function findSessionByJti(tokenJti: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.tokenJti, tokenJti))
    .limit(1);
  return row ?? null;
}

export async function revokeSessionByJti(tokenJti: string): Promise<string | null> {
  const db = getDb();
  const [row] = await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.tokenJti, tokenJti), isNull(sessions.revokedAt)))
    .returning({ userId: sessions.userId });
  return row?.userId ?? null;
}

export async function revokeAllUserSessions(
  userId: string,
  tx?: DbTransaction,
): Promise<string[]> {
  const executor = tx ?? getDb();
  const rows = await executor
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .returning({ tokenJti: sessions.tokenJti });
  return rows.map((r) => r.tokenJti);
}

export async function updateUserPassword(
  userId: string,
  passwordHash: string,
  tx?: DbTransaction,
): Promise<void> {
  const executor = tx ?? getDb();
  await executor
    .update(users)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function loadUserTenantContext(userId: string) {
  const db = getDb();
  const membershipRows = await db
    .select()
    .from(outletMemberships)
    .where(and(eq(outletMemberships.userId, userId), eq(outletMemberships.status, "active")))
    .orderBy(desc(outletMemberships.createdAt));

  if (membershipRows.length === 0) {
    const [ownedOrg] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.ownerUserId, userId))
      .limit(1);
    return { organization: ownedOrg ?? null, memberships: [] };
  }

  const primaryOrgId = membershipRows[0]!.organizationId;
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, primaryOrgId))
    .limit(1);

  return {
    organization: org ?? null,
    memberships: membershipRows.filter((m) => m.organizationId === primaryOrgId),
  };
}

export async function findInviteWithContextByHash(tokenHash: string) {
  const db = getDb();
  const [row] = await db
    .select({
      invite: staffInvites,
      organizationName: organizations.name,
      outletName: outlets.name,
    })
    .from(staffInvites)
    .innerJoin(organizations, eq(staffInvites.organizationId, organizations.id))
    .leftJoin(outlets, eq(staffInvites.outletId, outlets.id))
    .where(eq(staffInvites.tokenHash, tokenHash))
    .limit(1);
  return row ?? null;
}

export async function acceptInviteTx(params: {
  inviteId: string;
  organizationId: string;
  outletId: string | null;
  name: string;
  mobile: string;
  role: MembershipRole;
  account: InviteAcceptAccount;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const now = new Date();
    const [existingUser] = await tx
      .select()
      .from(users)
      .where(eq(users.mobile, params.mobile))
      .limit(1);

    // The caller proved ownership of one specific account, or that none existed. If the account
    // on this mobile changed since, accept nothing rather than attach an unverified account.
    let userRecord: typeof users.$inferSelect;
    if (params.account.kind === "existing") {
      if (!existingUser || existingUser.id !== params.account.userId) return null;
      const [updated] = await tx
        .update(users)
        .set({
          mobileVerifiedAt: existingUser.mobileVerifiedAt ?? now,
          updatedAt: now,
        })
        .where(eq(users.id, existingUser.id))
        .returning();
      userRecord = updated!;
    } else {
      if (existingUser) return null;
      const [inserted] = await tx
        .insert(users)
        .values({
          name: params.name,
          email: null,
          mobile: params.mobile,
          passwordHash: params.account.passwordHash,
          systemRole: "USER",
          mobileVerifiedAt: now,
          status: "active",
        })
        .returning();
      userRecord = inserted!;
    }

    const membershipWhere = params.outletId
      ? and(
          eq(outletMemberships.organizationId, params.organizationId),
          eq(outletMemberships.userId, userRecord.id),
          eq(outletMemberships.outletId, params.outletId),
        )
      : and(
          eq(outletMemberships.organizationId, params.organizationId),
          eq(outletMemberships.userId, userRecord.id),
          isNull(outletMemberships.outletId),
        );

    const [existingMembership] = await tx
      .select()
      .from(outletMemberships)
      .where(membershipWhere)
      .limit(1);

    if (existingMembership) {
      await tx
        .update(outletMemberships)
        .set({ role: params.role, status: "active", updatedAt: now })
        .where(eq(outletMemberships.id, existingMembership.id));
    } else {
      await tx.insert(outletMemberships).values({
        organizationId: params.organizationId,
        userId: userRecord.id,
        outletId: params.outletId,
        role: params.role,
        status: "active",
      });
    }

    await tx
      .update(staffInvites)
      .set({ acceptedAt: now })
      .where(eq(staffInvites.id, params.inviteId));

    return userRecord;
  });
}
