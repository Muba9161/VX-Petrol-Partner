import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { FuelId } from "@/types/domain";
import { users } from "./auth";
import {
  accountStatusEnum,
  entityTypeEnum,
  membershipRoleEnum,
  membershipStatusEnum,
  verificationStatusEnum,
} from "./enums";

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    status: accountStatusEnum("status").default("active").notNull(),
    foundingOfferClaimed: boolean("founding_offer_claimed").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("organizations_owner_user_id_idx").on(table.ownerUserId)],
);

export const businessEntities = pgTable(
  "business_entities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    legalName: text("legal_name").notNull(),
    entityType: entityTypeEnum("entity_type").notNull(),
    panEncrypted: text("pan_encrypted").notNull(),
    panMasked: varchar("pan_masked", { length: 16 }).notNull(),
    panHash: varchar("pan_hash", { length: 64 }).notNull(),
    gstin: varchar("gstin", { length: 15 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("business_entities_org_id_idx").on(table.organizationId),
    uniqueIndex("business_entities_org_pan_uq").on(table.organizationId, table.panHash),
  ],
);

export const outlets = pgTable(
  "outlets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    businessEntityId: uuid("business_entity_id")
      .notNull()
      .references(() => businessEntities.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    label: text("label").notNull(),
    omcBrand: text("omc_brand").notNull(),
    address: text("address").notNull(),
    city: text("city").notNull(),
    state: text("state").notNull(),
    pincode: varchar("pincode", { length: 6 }).notNull(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    hours: text("hours").notNull(),
    fuels: jsonb("fuels").$type<FuelId[]>().notNull(),
    facilities: jsonb("facilities").$type<string[]>().default([]).notNull(),
    isOpen: boolean("is_open").default(true).notNull(),
    saarthiVisibilityEnabled: boolean("saarthi_visibility_enabled").default(false).notNull(),
    verificationStatus: verificationStatusEnum("verification_status").default("unverified").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("outlets_org_id_idx").on(table.organizationId),
    index("outlets_entity_id_idx").on(table.businessEntityId),
    index("outlets_city_idx").on(table.city),
    uniqueIndex("outlets_org_label_uq").on(table.organizationId, sql`lower(${table.label})`),
  ],
);

export const outletMemberships = pgTable(
  "outlet_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id").references(() => outlets.id, { onDelete: "cascade" }),
    role: membershipRoleEnum("role").notNull(),
    status: membershipStatusEnum("status").default("active").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("outlet_memberships_org_id_idx").on(table.organizationId),
    index("outlet_memberships_user_id_idx").on(table.userId),
    index("outlet_memberships_outlet_id_idx").on(table.outletId),
    uniqueIndex("outlet_memberships_org_wide_uq")
      .on(table.organizationId, table.userId)
      .where(sql`${table.outletId} IS NULL`),
    uniqueIndex("outlet_memberships_outlet_uq")
      .on(table.organizationId, table.userId, table.outletId)
      .where(sql`${table.outletId} IS NOT NULL`),
  ],
);

export const staffInvites = pgTable(
  "staff_invites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id").references(() => outlets.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    mobile: varchar("mobile", { length: 13 }).notNull(),
    role: membershipRoleEnum("role").notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    invitedByUserId: uuid("invited_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("staff_invites_token_hash_uq").on(table.tokenHash),
    index("staff_invites_org_id_idx").on(table.organizationId),
    index("staff_invites_mobile_idx").on(table.mobile),
  ],
);
