import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { businessEntities, organizations, outlets, users } from "@/db/schema";

export async function queryOrganizationsDirectory(params: {
  q: string;
  page: number;
  limit: number;
}) {
  const db = getDb();
  const offset = (params.page - 1) * params.limit;
  const search = params.q ? `%${params.q}%` : null;

  const whereClause = search
    ? or(
        ilike(organizations.name, search),
        ilike(users.name, search),
        ilike(users.email, search),
        ilike(users.mobile, search),
      )
    : undefined;

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(organizations)
    .innerJoin(users, eq(organizations.ownerUserId, users.id))
    .where(whereClause);

  const items = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      status: organizations.status,
      foundingOfferClaimed: organizations.foundingOfferClaimed,
      createdAt: organizations.createdAt,
      ownerName: users.name,
      ownerEmail: users.email,
      ownerMobile: users.mobile,
      outletCount: sql<number>`(select count(*)::int from outlets o where o.organization_id = ${organizations.id})`,
      entityCount: sql<number>`(select count(*)::int from business_entities be where be.organization_id = ${organizations.id})`,
    })
    .from(organizations)
    .innerJoin(users, eq(organizations.ownerUserId, users.id))
    .where(whereClause)
    .orderBy(desc(organizations.createdAt))
    .limit(params.limit)
    .offset(offset);

  return {
    items: items.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    total: countRow?.total ?? 0,
    page: params.page,
    limit: params.limit,
  };
}

export async function queryOutletsDirectory(params: {
  q: string;
  page: number;
  limit: number;
}) {
  const db = getDb();
  const offset = (params.page - 1) * params.limit;
  const search = params.q ? `%${params.q}%` : null;

  const whereClause = search
    ? or(
        ilike(outlets.name, search),
        ilike(outlets.city, search),
        ilike(outlets.state, search),
        ilike(outlets.pincode, search),
        ilike(outlets.omcBrand, search),
        ilike(organizations.name, search),
        ilike(businessEntities.legalName, search),
      )
    : undefined;

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(outlets)
    .innerJoin(organizations, eq(outlets.organizationId, organizations.id))
    .innerJoin(businessEntities, eq(outlets.businessEntityId, businessEntities.id))
    .where(whereClause);

  const items = await db
    .select({
      id: outlets.id,
      name: outlets.name,
      label: outlets.label,
      omcBrand: outlets.omcBrand,
      city: outlets.city,
      state: outlets.state,
      pincode: outlets.pincode,
      isOpen: outlets.isOpen,
      saarthiVisibilityEnabled: outlets.saarthiVisibilityEnabled,
      verificationStatus: outlets.verificationStatus,
      createdAt: outlets.createdAt,
      organizationId: organizations.id,
      organizationName: organizations.name,
      entityLegalName: businessEntities.legalName,
      entityType: businessEntities.entityType,
    })
    .from(outlets)
    .innerJoin(organizations, eq(outlets.organizationId, organizations.id))
    .innerJoin(businessEntities, eq(outlets.businessEntityId, businessEntities.id))
    .where(whereClause)
    .orderBy(desc(outlets.createdAt))
    .limit(params.limit)
    .offset(offset);

  return {
    items: items.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    total: countRow?.total ?? 0,
    page: params.page,
    limit: params.limit,
  };
}
