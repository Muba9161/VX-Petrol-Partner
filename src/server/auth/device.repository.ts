import { and, asc, count, eq, gt, isNull } from "drizzle-orm";
import { getDb, type DbTransaction } from "@/db";
import { deviceTokens } from "@/db/schema";

const deviceColumns = {
  id: deviceTokens.id,
  name: deviceTokens.name,
  platform: deviceTokens.platform,
  lastUsedAt: deviceTokens.lastUsedAt,
  expiresAt: deviceTokens.expiresAt,
  createdAt: deviceTokens.createdAt,
};

export async function countActiveDevices(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ total: count() })
    .from(deviceTokens)
    .where(
      and(
        eq(deviceTokens.userId, userId),
        isNull(deviceTokens.revokedAt),
        gt(deviceTokens.expiresAt, new Date()),
      ),
    );
  return row?.total ?? 0;
}

export async function insertDeviceToken(params: {
  userId: string;
  tokenHash: string;
  name: string;
  platform: string;
  expiresAt: Date;
}) {
  const [row] = await getDb().insert(deviceTokens).values(params).returning(deviceColumns);
  return row!;
}

export async function findActiveDeviceByHash(tokenHash: string) {
  const [row] = await getDb()
    .select({ ...deviceColumns, userId: deviceTokens.userId })
    .from(deviceTokens)
    .where(
      and(
        eq(deviceTokens.tokenHash, tokenHash),
        isNull(deviceTokens.revokedAt),
        gt(deviceTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function markDeviceUsed(id: string, expiresAt: Date): Promise<void> {
  await getDb()
    .update(deviceTokens)
    .set({ lastUsedAt: new Date(), expiresAt })
    .where(eq(deviceTokens.id, id));
}

export async function listActiveDevices(userId: string) {
  return getDb()
    .select(deviceColumns)
    .from(deviceTokens)
    .where(
      and(
        eq(deviceTokens.userId, userId),
        isNull(deviceTokens.revokedAt),
        gt(deviceTokens.expiresAt, new Date()),
      ),
    )
    .orderBy(asc(deviceTokens.createdAt))
    .limit(50);
}

/** Revokes one device that belongs to `userId`; false when it is not theirs or already revoked. */
export async function revokeDevice(userId: string, deviceId: string): Promise<boolean> {
  const rows = await getDb()
    .update(deviceTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(deviceTokens.id, deviceId),
        eq(deviceTokens.userId, userId),
        isNull(deviceTokens.revokedAt),
      ),
    )
    .returning({ id: deviceTokens.id });
  return rows.length > 0;
}

export async function revokeAllUserDevices(userId: string, tx?: DbTransaction): Promise<number> {
  const executor = tx ?? getDb();
  const rows = await executor
    .update(deviceTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(deviceTokens.userId, userId), isNull(deviceTokens.revokedAt)))
    .returning({ id: deviceTokens.id });
  return rows.length;
}
