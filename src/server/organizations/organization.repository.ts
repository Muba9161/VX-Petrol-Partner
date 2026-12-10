import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { organizations, outletMemberships } from "@/db/schema";

export async function findOrganizationByOwnerUserId(ownerUserId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.ownerUserId, ownerUserId))
    .limit(1);
  return row ?? null;
}

export async function createOrganizationWithOwnerTx(params: {
  ownerUserId: string;
  name: string;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [org] = await tx
      .insert(organizations)
      .values({
        ownerUserId: params.ownerUserId,
        name: params.name,
        status: "active",
        foundingOfferClaimed: false,
      })
      .returning();

    await tx.insert(outletMemberships).values({
      organizationId: org!.id,
      userId: params.ownerUserId,
      outletId: null,
      role: "Owner",
      status: "active",
    });

    return org!;
  });
}

export async function updateOrganizationById(organizationId: string, name: string) {
  const db = getDb();
  const [row] = await db
    .update(organizations)
    .set({ name, updatedAt: new Date() })
    .where(eq(organizations.id, organizationId))
    .returning();
  return row ?? null;
}
