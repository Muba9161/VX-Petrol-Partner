import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { outlets } from "@/db/schema";
import type { FuelId } from "@/types/domain";

export async function listOutletsByOrg(
  organizationId: string,
  permittedOutletIds: string[] | null,
) {
  const db = getDb();
  if (permittedOutletIds !== null) {
    if (permittedOutletIds.length === 0) return [];
    return db
      .select()
      .from(outlets)
      .where(
        and(
          eq(outlets.organizationId, organizationId),
          inArray(outlets.id, permittedOutletIds),
        ),
      )
      .orderBy(asc(outlets.createdAt));
  }

  return db
    .select()
    .from(outlets)
    .where(eq(outlets.organizationId, organizationId))
    .orderBy(asc(outlets.createdAt));
}

export async function listOutletsByEntityInOrg(
  organizationId: string,
  businessEntityId: string,
) {
  const db = getDb();
  return db
    .select()
    .from(outlets)
    .where(
      and(
        eq(outlets.organizationId, organizationId),
        eq(outlets.businessEntityId, businessEntityId),
      ),
    );
}

export async function findOutletById(outletId: string) {
  const db = getDb();
  const [row] = await db.select().from(outlets).where(eq(outlets.id, outletId)).limit(1);
  return row ?? null;
}

export async function findOutletByLabelInOrg(organizationId: string, label: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(outlets)
    .where(
      and(
        eq(outlets.organizationId, organizationId),
        sql`lower(${outlets.label}) = lower(${label})`,
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function insertOutlet(params: {
  organizationId: string;
  businessEntityId: string;
  name: string;
  label: string;
  omcBrand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  hours: string;
  fuels: FuelId[];
  facilities: string[];
  isOpen: boolean;
}) {
  const db = getDb();
  const [row] = await db
    .insert(outlets)
    .values({
      ...params,
      saarthiVisibilityEnabled: false,
      verificationStatus: "unverified",
    })
    .returning();
  return row!;
}

export async function updateOutletInOrg(
  organizationId: string,
  outletId: string,
  patch: Partial<{
    businessEntityId: string;
    name: string;
    label: string;
    omcBrand: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    latitude: number | null;
    longitude: number | null;
    hours: string;
    fuels: FuelId[];
    facilities: string[];
    isOpen: boolean;
    saarthiVisibilityEnabled: boolean;
  }>,
) {
  const db = getDb();
  const [row] = await db
    .update(outlets)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(outlets.id, outletId), eq(outlets.organizationId, organizationId)))
    .returning();
  return row ?? null;
}
