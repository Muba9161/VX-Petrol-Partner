import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { businessEntities } from "@/db/schema";
import type { EntityType } from "@/db/schema/enums";

export async function listBusinessEntitiesByOrg(organizationId: string) {
  const db = getDb();
  return db
    .select()
    .from(businessEntities)
    .where(eq(businessEntities.organizationId, organizationId))
    .orderBy(asc(businessEntities.createdAt));
}

export async function findBusinessEntityInOrg(organizationId: string, entityId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(businessEntities)
    .where(
      and(
        eq(businessEntities.id, entityId),
        eq(businessEntities.organizationId, organizationId),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function findBusinessEntityByPanHash(organizationId: string, panHash: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(businessEntities)
    .where(
      and(
        eq(businessEntities.organizationId, organizationId),
        eq(businessEntities.panHash, panHash),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function insertBusinessEntity(params: {
  organizationId: string;
  legalName: string;
  entityType: EntityType;
  panEncrypted: string;
  panMasked: string;
  panHash: string;
  gstin: string | null;
}) {
  const db = getDb();
  const [row] = await db.insert(businessEntities).values(params).returning();
  return row!;
}

export async function updateBusinessEntityInOrg(
  organizationId: string,
  entityId: string,
  patch: Partial<{ legalName: string; entityType: EntityType; gstin: string | null }>,
) {
  const db = getDb();
  const [row] = await db
    .update(businessEntities)
    .set({ ...patch, updatedAt: new Date() })
    .where(
      and(
        eq(businessEntities.id, entityId),
        eq(businessEntities.organizationId, organizationId),
      ),
    )
    .returning();
  return row ?? null;
}
