import { and, desc, eq, inArray, like, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  businessEntities,
  invoices,
  organizations,
  outlets,
  paymentEvents,
  subscriptions,
  type InvoiceLineItem,
} from "@/db/schema";
import type {
  BillingGateway,
  BillingPlanCode,
  InvoiceStatus,
  SubscriptionStatus,
} from "@/db/schema/enums";
import {
  derivePlanCodeFromInvoice,
  FOUNDING_MAX_CYCLES,
  STANDARD_OUTLET_PAISE,
} from "./pricing";

export async function findSubscriptionByOrgId(organizationId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId))
    .limit(1);
  return row ?? null;
}

export async function markSubscriptionExpiredIfElapsed(
  subscriptionId: string,
  now = new Date(),
) {
  const db = getDb();
  const [updated] = await db
    .update(subscriptions)
    .set({ status: "expired", updatedAt: now })
    .where(
      and(
        eq(subscriptions.id, subscriptionId),
        inArray(subscriptions.status, ["active", "trialing"]),
        lte(subscriptions.currentPeriodEnd, now),
      ),
    )
    .returning();
  return updated ?? null;
}

export async function listInvoicesByOrgId(organizationId: string, limit = 25) {
  const db = getDb();
  return db
    .select()
    .from(invoices)
    .where(eq(invoices.organizationId, organizationId))
    .orderBy(desc(invoices.createdAt))
    .limit(limit);
}

export async function findInvoiceByIdInOrg(organizationId: string, invoiceId: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.organizationId, organizationId)))
    .limit(1);
  return row ?? null;
}

export async function findInvoiceByNumber(invoiceNumber: string) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.invoiceNumber, invoiceNumber))
    .limit(1);
  return row ?? null;
}

export async function countOutletsInOrg(organizationId: string): Promise<number> {
  const db = getDb();
  const rows = await db
    .select({ id: outlets.id })
    .from(outlets)
    .where(eq(outlets.organizationId, organizationId));
  return rows.length;
}

export async function listOutletIdsInOrg(organizationId: string): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({ id: outlets.id })
    .from(outlets)
    .where(eq(outlets.organizationId, organizationId));
  return rows.map((r) => r.id);
}

export async function findOrgBillingProfile(organizationId: string) {
  const db = getDb();
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);
  const [entity] = await db
    .select()
    .from(businessEntities)
    .where(eq(businessEntities.organizationId, organizationId))
    .limit(1);
  const [outlet] = await db
    .select({ state: outlets.state })
    .from(outlets)
    .where(eq(outlets.organizationId, organizationId))
    .limit(1);

  return {
    organization: org ?? null,
    primaryEntity: entity ?? null,
    primaryOutletState: outlet?.state ?? null,
  };
}

export async function createSubscriptionAndInvoiceTx(params: {
  organizationId: string;
  planCode: BillingPlanCode;
  initialSubStatus: SubscriptionStatus;
  outletQuantity: number;
  unitPricePaise: number;
  foundingDiscountCyclesRemaining: number;
  periodStart: Date;
  periodEnd: Date;
  gatewayProvider: BillingGateway;
  gatewaySubscriptionId: string | null;
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  lineItems: InvoiceLineItem[];
  claimFoundingOnOrg: boolean;
}) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const year = params.periodStart.getUTCFullYear();
    const prefix = `VX-INV-${year}-`;
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(cast(${prefix} as text)))`);

    const [latest] = await tx
      .select({ invoiceNumber: invoices.invoiceNumber })
      .from(invoices)
      .where(like(invoices.invoiceNumber, `${prefix}%`))
      .orderBy(desc(invoices.invoiceNumber))
      .limit(1);

    const lastSeq = latest ? Number(latest.invoiceNumber.slice(prefix.length)) || 0 : 0;
    const invoiceNumber = `${prefix}${String(lastSeq + 1).padStart(4, "0")}`;

    let [subscription] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, params.organizationId))
      .limit(1);

    if (!subscription) {
      if (params.claimFoundingOnOrg) {
        await tx
          .update(organizations)
          .set({ foundingOfferClaimed: true, updatedAt: new Date() })
          .where(eq(organizations.id, params.organizationId));
      }

      const [createdSub] = await tx
        .insert(subscriptions)
        .values({
          organizationId: params.organizationId,
          planCode: params.planCode,
          status: params.initialSubStatus,
          outletQuantity: params.outletQuantity,
          unitPricePaise: params.unitPricePaise,
          foundingDiscountCyclesRemaining: params.foundingDiscountCyclesRemaining,
          currentPeriodStart: params.periodStart,
          currentPeriodEnd: params.periodEnd,
          gatewayProvider: params.gatewayProvider,
          gatewaySubscriptionId: params.gatewaySubscriptionId,
        })
        .returning();
      subscription = createdSub!;
    }

    const [invoice] = await tx
      .insert(invoices)
      .values({
        organizationId: params.organizationId,
        subscriptionId: subscription!.id,
        invoiceNumber,
        billingPeriodStart: params.periodStart,
        billingPeriodEnd: params.periodEnd,
        outletCount: params.outletQuantity,
        subtotalPaise: params.subtotalPaise,
        discountPaise: params.discountPaise,
        taxablePaise: params.taxablePaise,
        cgstPaise: params.cgstPaise,
        sgstPaise: params.sgstPaise,
        igstPaise: params.igstPaise,
        totalPaise: params.totalPaise,
        currency: "INR",
        status: "issued" satisfies InvoiceStatus,
        lineItemsJson: params.lineItems,
      })
      .returning();

    return { subscription: subscription!, invoice: invoice! };
  });
}

export async function settleInvoiceAndRecordEventTx(params: {
  organizationId: string;
  invoiceId: string;
  gatewayProvider: BillingGateway;
  gatewayEventId: string;
  eventType: string;
  amountPaise: number;
  rawPayloadSanitized: Record<string, unknown>;
}): Promise<
  | { deduplicated: true }
  | {
      deduplicated: false;
      invoice: typeof invoices.$inferSelect;
      subscription: typeof subscriptions.$inferSelect;
    }
> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existingEvent] = await tx
      .select()
      .from(paymentEvents)
      .where(eq(paymentEvents.gatewayEventId, params.gatewayEventId))
      .limit(1);

    if (existingEvent) {
      return { deduplicated: true };
    }

    const [inv] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, params.invoiceId), eq(invoices.organizationId, params.organizationId)))
      .limit(1);

    if (!inv) {
      throw new Error("INVOICE_NOT_FOUND");
    }

    if (inv.status === "paid" || inv.status === "void") {
      await tx.insert(paymentEvents).values({
        organizationId: params.organizationId,
        invoiceId: inv.id,
        gatewayProvider: params.gatewayProvider,
        gatewayEventId: params.gatewayEventId,
        eventType: params.eventType,
        amountPaise: params.amountPaise,
        status: "ignored_already_settled",
        rawPayloadSanitized: params.rawPayloadSanitized,
      });
      return { deduplicated: true };
    }

    const now = new Date();
    const [updatedInvoice] = await tx
      .update(invoices)
      .set({ status: "paid", paidAt: now })
      .where(eq(invoices.id, inv.id))
      .returning();

    const [sub] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.id, inv.subscriptionId))
      .limit(1);

    const [org] = await tx
      .select({ foundingOfferClaimed: organizations.foundingOfferClaimed })
      .from(organizations)
      .where(eq(organizations.id, inv.organizationId))
      .limit(1);

    const appliedPlanCode = derivePlanCodeFromInvoice(inv);
    let nextCyclesRemaining = sub?.foundingDiscountCyclesRemaining ?? 0;
    if (inv.discountPaise > 0) {
      if (sub && sub.foundingDiscountCyclesRemaining > 0) {
        nextCyclesRemaining = sub.foundingDiscountCyclesRemaining - 1;
      } else if (org && !org.foundingOfferClaimed) {
        nextCyclesRemaining = FOUNDING_MAX_CYCLES - 1;
      } else {
        nextCyclesRemaining = 0;
      }
      await tx
        .update(organizations)
        .set({ foundingOfferClaimed: true, updatedAt: now })
        .where(eq(organizations.id, inv.organizationId));
    }

    const [updatedSub] = await tx
      .update(subscriptions)
      .set({
        status: "active",
        planCode: appliedPlanCode,
        outletQuantity: inv.outletCount,
        unitPricePaise: STANDARD_OUTLET_PAISE,
        currentPeriodStart: inv.billingPeriodStart,
        currentPeriodEnd: inv.billingPeriodEnd,
        foundingDiscountCyclesRemaining: nextCyclesRemaining,
        gatewayProvider: params.gatewayProvider,
        updatedAt: now,
      })
      .where(eq(subscriptions.id, inv.subscriptionId))
      .returning();

    await tx.insert(paymentEvents).values({
      organizationId: params.organizationId,
      invoiceId: inv.id,
      gatewayProvider: params.gatewayProvider,
      gatewayEventId: params.gatewayEventId,
      eventType: params.eventType,
      amountPaise: params.amountPaise,
      status: "processed",
      rawPayloadSanitized: params.rawPayloadSanitized,
    });

    return {
      deduplicated: false,
      invoice: updatedInvoice!,
      subscription: updatedSub!,
    };
  });
}

/**
 * Records a failed payment and marks the subscription past_due only when the invoice is still
 * unpaid and is the subscription's latest invoice. A failure that arrives after the invoice was
 * settled or superseded is recorded but changes nothing, and reports `deduplicated: true`.
 */
export async function recordFailedPaymentAndMarkPastDueTx(params: {
  organizationId: string;
  invoiceId: string;
  subscriptionId: string;
  gatewayProvider: BillingGateway;
  gatewayEventId: string;
  eventType: string;
  amountPaise: number;
  rawPayloadSanitized: Record<string, unknown>;
}): Promise<{ deduplicated: boolean }> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existingEvent] = await tx
      .select()
      .from(paymentEvents)
      .where(eq(paymentEvents.gatewayEventId, params.gatewayEventId))
      .limit(1);

    if (existingEvent) {
      return { deduplicated: true };
    }

    // The row lock makes a concurrent success webhook settle either before this read or after commit.
    const [inv] = await tx
      .select({ status: invoices.status })
      .from(invoices)
      .where(and(eq(invoices.id, params.invoiceId), eq(invoices.organizationId, params.organizationId)))
      .limit(1)
      .for("update");

    if (!inv) {
      throw new Error("INVOICE_NOT_FOUND");
    }

    const [latestInvoice] = await tx
      .select({ id: invoices.id })
      .from(invoices)
      .where(eq(invoices.subscriptionId, params.subscriptionId))
      .orderBy(desc(invoices.createdAt), desc(invoices.invoiceNumber))
      .limit(1);

    const isCurrentUnpaidInvoice =
      inv.status === "issued" && latestInvoice?.id === params.invoiceId;
    const alreadySettled = inv.status === "paid" || inv.status === "void";

    await tx.insert(paymentEvents).values({
      organizationId: params.organizationId,
      invoiceId: params.invoiceId,
      gatewayProvider: params.gatewayProvider,
      gatewayEventId: params.gatewayEventId,
      eventType: params.eventType,
      amountPaise: params.amountPaise,
      status: isCurrentUnpaidInvoice
        ? "failed"
        : alreadySettled
          ? "ignored_already_settled"
          : "ignored_not_current",
      rawPayloadSanitized: params.rawPayloadSanitized,
    });

    if (!isCurrentUnpaidInvoice) {
      return { deduplicated: true };
    }

    await tx
      .update(subscriptions)
      .set({ status: "past_due", updatedAt: new Date() })
      .where(eq(subscriptions.id, params.subscriptionId));

    return { deduplicated: false };
  });
}
