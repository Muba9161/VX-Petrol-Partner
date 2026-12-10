import {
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
import {
  billingGatewayEnum,
  billingPlanCodeEnum,
  invoiceStatusEnum,
  subscriptionStatusEnum,
} from "./enums";
import { organizations } from "./tenants";

export interface InvoiceLineItem {
  code: string;
  description: string;
  quantity: number;
  unitPricePaise: number;
  discountPaise: number;
  taxablePaise: number;
}

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    planCode: billingPlanCodeEnum("plan_code").notNull(),
    status: subscriptionStatusEnum("status").default("incomplete").notNull(),
    outletQuantity: integer("outlet_quantity").default(1).notNull(),
    unitPricePaise: integer("unit_price_paise").default(149900).notNull(),
    foundingDiscountCyclesRemaining: integer("founding_discount_cycles_remaining")
      .default(0)
      .notNull(),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    gatewayProvider: billingGatewayEnum("gateway_provider").default("mock").notNull(),
    gatewaySubscriptionId: text("gateway_subscription_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("subscriptions_org_id_uq").on(table.organizationId)],
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "cascade" }),
    invoiceNumber: varchar("invoice_number", { length: 32 }).notNull(),
    billingPeriodStart: timestamp("billing_period_start", { withTimezone: true }).notNull(),
    billingPeriodEnd: timestamp("billing_period_end", { withTimezone: true }).notNull(),
    outletCount: integer("outlet_count").notNull(),
    subtotalPaise: integer("subtotal_paise").notNull(),
    discountPaise: integer("discount_paise").notNull(),
    taxablePaise: integer("taxable_paise").notNull(),
    cgstPaise: integer("cgst_paise").notNull(),
    sgstPaise: integer("sgst_paise").notNull(),
    igstPaise: integer("igst_paise").notNull(),
    totalPaise: integer("total_paise").notNull(),
    currency: varchar("currency", { length: 3 }).default("INR").notNull(),
    status: invoiceStatusEnum("status").default("issued").notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    lineItemsJson: jsonb("line_items_json").$type<InvoiceLineItem[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("invoices_invoice_number_uq").on(table.invoiceNumber),
    index("invoices_org_created_idx").on(table.organizationId, table.createdAt),
    index("invoices_subscription_idx").on(table.subscriptionId),
  ],
);

export const paymentEvents = pgTable(
  "payment_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
    gatewayProvider: billingGatewayEnum("gateway_provider").notNull(),
    gatewayEventId: varchar("gateway_event_id", { length: 128 }).notNull(),
    eventType: text("event_type").notNull(),
    amountPaise: integer("amount_paise").notNull(),
    status: text("status").notNull(),
    rawPayloadSanitized: jsonb("raw_payload_sanitized").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("payment_events_gateway_event_id_uq").on(table.gatewayEventId),
    index("payment_events_org_created_idx").on(table.organizationId, table.createdAt),
  ],
);
