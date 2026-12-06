import { sql } from "drizzle-orm";
import {
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import {
  equipmentCategoryEnum,
  equipmentStatusEnum,
  leaveStatusEnum,
  leaveTypeEnum,
  shiftStatusEnum,
  ticketPriorityEnum,
  ticketStatusEnum,
} from "./enums";
import { organizations, outlets } from "./tenants";

export interface ChecklistEntryItem {
  id: string;
  label: string;
  category: string;
  checked: boolean;
  checkedAt: string | null;
}

export const staffShifts = pgTable(
  "staff_shifts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    shiftDate: date("shift_date").notNull(),
    startTime: varchar("start_time", { length: 16 }).notNull(),
    endTime: varchar("end_time", { length: 16 }).notNull(),
    roleLabel: text("role_label").notNull(),
    status: shiftStatusEnum("status").default("scheduled").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("staff_shifts_org_id_idx").on(table.organizationId),
    index("staff_shifts_outlet_date_idx").on(table.outletId, table.shiftDate),
    index("staff_shifts_user_date_idx").on(table.userId, table.shiftDate),
  ],
);

export const attendanceLogs = pgTable(
  "attendance_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    shiftId: uuid("shift_id").references(() => staffShifts.id, { onDelete: "set null" }),
    clockInAt: timestamp("clock_in_at", { withTimezone: true }).defaultNow().notNull(),
    clockOutAt: timestamp("clock_out_at", { withTimezone: true }),
    durationMinutes: integer("duration_minutes"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("attendance_logs_org_id_idx").on(table.organizationId),
    index("attendance_logs_outlet_id_idx").on(table.outletId),
    index("attendance_logs_user_id_idx").on(table.userId),
    uniqueIndex("attendance_logs_open_user_uq")
      .on(table.userId)
      .where(sql`${table.clockOutAt} IS NULL`),
  ],
);

export const leaveRequests = pgTable(
  "leave_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    leaveType: leaveTypeEnum("leave_type").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    reason: text("reason").notNull(),
    status: leaveStatusEnum("status").default("pending").notNull(),
    reviewedByUserId: uuid("reviewed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("leave_requests_org_id_idx").on(table.organizationId),
    index("leave_requests_outlet_id_idx").on(table.outletId),
    index("leave_requests_user_id_idx").on(table.userId),
    index("leave_requests_status_idx").on(table.status),
  ],
);

export const shiftChecklists = pgTable(
  "shift_checklists",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    shiftDate: date("shift_date").notNull(),
    itemsJson: jsonb("items_json").$type<ChecklistEntryItem[]>().notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("shift_checklists_outlet_user_date_uq").on(
      table.outletId,
      table.userId,
      table.shiftDate,
    ),
    index("shift_checklists_org_id_idx").on(table.organizationId),
  ],
);

export const outletEquipment = pgTable(
  "outlet_equipment",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: equipmentCategoryEnum("category").notNull(),
    serialOrCode: varchar("serial_or_code", { length: 80 }).notNull(),
    installedAt: date("installed_at"),
    warrantyUntil: date("warranty_until"),
    status: equipmentStatusEnum("status").default("operational").notNull(),
    lastServicedAt: timestamp("last_serviced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("outlet_equipment_org_id_idx").on(table.organizationId),
    index("outlet_equipment_outlet_id_idx").on(table.outletId),
  ],
);

export const maintenanceTickets = pgTable(
  "maintenance_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    outletId: uuid("outlet_id")
      .notNull()
      .references(() => outlets.id, { onDelete: "cascade" }),
    equipmentId: uuid("equipment_id").references(() => outletEquipment.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    priority: ticketPriorityEnum("priority").default("medium").notNull(),
    status: ticketStatusEnum("status").default("open").notNull(),
    reportedByUserId: uuid("reported_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    assignedToUserId: uuid("assigned_to_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    resolutionNotes: text("resolution_notes"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("maintenance_tickets_org_id_idx").on(table.organizationId),
    index("maintenance_tickets_outlet_id_idx").on(table.outletId),
    index("maintenance_tickets_status_idx").on(table.status),
  ],
);
