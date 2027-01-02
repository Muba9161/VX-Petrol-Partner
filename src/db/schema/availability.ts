import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import {
  availabilitySourceEnum,
  availabilityStateEnum,
  fuelCodeEnum,
  saarthiSyncStatusEnum,
  saarthiSyncTypeEnum,
} from "./enums";
import { organizations, outlets } from "./tenants";

export const outletFuelAvailability = pgTable(
  "outlet_fuel_availability",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    fuelCode: fuelCodeEnum("fuel_code").notNull(),
    state: availabilityStateEnum("state").default("unknown").notNull(),
    updatedByUserId: uuid("updated_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    updateSource: availabilitySourceEnum("update_source").notNull(),
    note: text("note"),
    reportedAt: timestamp("reported_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("outlet_fuel_availability_outlet_fuel_uq").on(table.outletId, table.fuelCode),
    index("outlet_fuel_availability_org_idx").on(table.organizationId),
  ],
);

export const availabilityLogs = pgTable(
  "availability_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    fuelCode: fuelCodeEnum("fuel_code").notNull(),
    previousState: availabilityStateEnum("previous_state"),
    newState: availabilityStateEnum("new_state").notNull(),
    updatedByUserId: uuid("updated_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    updateSource: availabilitySourceEnum("update_source").notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("availability_logs_outlet_created_idx").on(table.outletId, table.createdAt),
    index("availability_logs_org_idx").on(table.organizationId),
  ],
);

export const saarthiSyncLogs = pgTable(
  "saarthi_sync_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    syncType: saarthiSyncTypeEnum("sync_type").notNull(),
    eligible: boolean("eligible").notNull(),
    payloadSnapshot: jsonb("payload_snapshot").$type<Record<string, unknown> | null>(),
    status: saarthiSyncStatusEnum("status").notNull(),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("saarthi_sync_logs_outlet_created_idx").on(table.outletId, table.createdAt),
    index("saarthi_sync_logs_org_idx").on(table.organizationId),
  ],
);
