import { and, desc, eq, inArray, isNotNull, like, lte, sql } from "drizzle-orm";
import { getDb, type DbTransaction } from "@/db";
import {
  businessEntities,
  foundingOfferClaims,
  foundingOfferPool,
  invoices,
  organizations,
  outlets,
  paymentEvents,
  subscriptions,
} from "@/db/schema";
import type {
  BillingGateway,
  BillingPlanCode,
  InvoiceStatus,
} from "@/db/schema/enums";
import { ConflictError } from "@/server/lib/http";
import {
  calculateInvoiceBreakdown,
  derivePlanCodeFromInvoice,
  FOUNDING_COUPON_CODE,
  FOUNDING_MAX_CYCLES,
  FOUNDING_MAX_PLACES,
  STANDARD_OUTLET_PAISE,
} from "./pricing";

export interface FoundingPoolSnapshot {
  maxPlaces: number;
  heldCount: number;
  paidCount: number;
  placesRemaining: number;
}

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

async function ensureLockedPoolTx(tx: DbTransaction, now = new Date()) {
  await tx
    .insert(foundingOfferPool)
    .values({
      id: 1,
      maxPlaces: FOUNDING_MAX_PLACES,
      heldCount: 0,
      paidCount: 0,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: foundingOfferPool.id });

  const [pool] = await tx
    .select()
    .from(foundingOfferPool)
    .where(eq(foundingOfferPool.id, 1))
    .limit(1)
    .for("update");

  return pool!;
}

async function releaseExpiredFoundingHoldsTx(
  tx: DbTransaction,
  pool: typeof foundingOfferPool.$inferSelect,
  now = new Date(),
) {
  const expiredInvoices = await tx
    .update(invoices)
    .set({ status: "void" })
    .where(
      and(
        eq(invoices.status, "issued"),
        isNotNull(invoices.dueAt),
        lte(invoices.dueAt, now),
      ),
    )
    .returning({ id: invoices.id });

  const expiredIds = expiredInvoices.map((i) => i.id);
  const expiredClaims = await tx
    .select({
      id: foundingOfferClaims.id,
      heldInvoiceId: foundingOfferClaims.heldInvoiceId,
      heldUntil: foundingOfferClaims.heldUntil,
    })
    .from(foundingOfferClaims)
    .where(eq(foundingOfferClaims.status, "held"));

  const claimIdsToRelease = expiredClaims
    .filter(
      (c) =>
        (c.heldUntil !== null && c.heldUntil.getTime() <= now.getTime()) ||
        (c.heldInvoiceId !== null && expiredIds.includes(c.heldInvoiceId)),
    )
    .map((c) => c.id);

  let nextHeld = pool.heldCount;
  if (claimIdsToRelease.length > 0) {
    const deleted = await tx
      .delete(foundingOfferClaims)
      .where(
        and(
          inArray(foundingOfferClaims.id, claimIdsToRelease),
          eq(foundingOfferClaims.status, "held"),
        ),
      )
      .returning({ id: foundingOfferClaims.id });

    if (deleted.length > 0) {
      nextHeld = Math.max(0, pool.heldCount - deleted.length);
      await tx
        .update(foundingOfferPool)
        .set({ heldCount: nextHeld, updatedAt: now })
        .where(eq(foundingOfferPool.id, 1));
    }
  }

  return {
    ...pool,
    heldCount: nextHeld,
  };
}

export async function reconcileExpiredHoldsAndGetPool(
  organizationId: string,
  now = new Date(),
): Promise<{
  pool: FoundingPoolSnapshot;
  orgClaimStatus: "held" | "paid" | null;
}> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const locked = await ensureLockedPoolTx(tx, now);
    const updatedPool = await releaseExpiredFoundingHoldsTx(tx, locked, now);
    const [claim] = await tx
      .select({ status: foundingOfferClaims.status })
      .from(foundingOfferClaims)
      .where(eq(foundingOfferClaims.organizationId, organizationId))
      .limit(1);

    return {
      pool: {
        maxPlaces: updatedPool.maxPlaces,
        heldCount: updatedPool.heldCount,
        paidCount: updatedPool.paidCount,
        placesRemaining: Math.max(
          0,
          updatedPool.maxPlaces - updatedPool.heldCount - updatedPool.paidCount,
        ),
      },
      orgClaimStatus: claim?.status ?? null,
    };
  });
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
  outletQuantity: number;
  requestFoundingOffer: boolean;
  buyerStateCode: string | null;
  supplierStateCode: string;
  periodStart: Date;
  periodEnd: Date;
  dueAt: Date;
  gatewayProvider: BillingGateway;
  gatewaySubscriptionId: string | null;
}): Promise<{
  reused: boolean;
  subscription: typeof subscriptions.$inferSelect;
  invoice: typeof invoices.$inferSelect;
}> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const year = params.periodStart.getUTCFullYear();
    const prefix = `VX-INV-${year}-`;
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(cast(${prefix} as text)))`);

    const lockedPool = await ensureLockedPoolTx(tx, params.periodStart);
    const pool = await releaseExpiredFoundingHoldsTx(tx, lockedPool, params.periodStart);

    const [org] = await tx
      .select({ foundingOfferClaimed: organizations.foundingOfferClaimed })
      .from(organizations)
      .where(eq(organizations.id, params.organizationId))
      .limit(1);

    let [subscription] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.organizationId, params.organizationId))
      .limit(1)
      .for("update");

    const [orgClaim] = await tx
      .select()
      .from(foundingOfferClaims)
      .where(eq(foundingOfferClaims.organizationId, params.organizationId))
      .limit(1)
      .for("update");

    const alreadyPaidOwner = Boolean(org?.foundingOfferClaimed || orgClaim?.status === "paid");

    let applyFoundingDiscount = false;
    let reserveNewHold = false;
    let keepExistingHold = false;
    let releaseExistingHold = false;

    if (alreadyPaidOwner) {
      applyFoundingDiscount =
        (subscription?.foundingDiscountCyclesRemaining ?? 0) > 0 && params.requestFoundingOffer;
    } else if (orgClaim?.status === "held") {
      if (params.requestFoundingOffer) {
        applyFoundingDiscount = true;
        keepExistingHold = true;
      } else {
        applyFoundingDiscount = false;
        releaseExistingHold = true;
      }
    } else if (params.requestFoundingOffer && pool.heldCount + pool.paidCount < pool.maxPlaces) {
      applyFoundingDiscount = true;
      reserveNewHold = true;
    }

    const targetPlanCode: BillingPlanCode = applyFoundingDiscount ? "founding_100" : "standard";

    if (subscription && !releaseExistingHold) {
      const openInvoices = await tx
        .select()
        .from(invoices)
        .where(
          and(
            eq(invoices.organizationId, params.organizationId),
            eq(invoices.status, "issued"),
          ),
        )
        .orderBy(desc(invoices.createdAt))
        .limit(5);

      const reusable = openInvoices.find(
        (inv) =>
          inv.outletCount === params.outletQuantity &&
          derivePlanCodeFromInvoice(inv) === targetPlanCode &&
          inv.billingPeriodEnd.getTime() > params.periodStart.getTime() &&
          (!inv.dueAt || inv.dueAt.getTime() > params.periodStart.getTime()),
      );
      if (reusable) {
        return { reused: true, subscription, invoice: reusable };
      }
    }

    if (keepExistingHold && orgClaim?.heldInvoiceId) {
      await tx
        .update(invoices)
        .set({ status: "void" })
        .where(
          and(
            eq(invoices.id, orgClaim.heldInvoiceId),
            eq(invoices.organizationId, params.organizationId),
            eq(invoices.status, "issued"),
          ),
        );
    }

    if (releaseExistingHold && orgClaim) {
      if (orgClaim.heldInvoiceId) {
        await tx
          .update(invoices)
          .set({ status: "void" })
          .where(
            and(
              eq(invoices.id, orgClaim.heldInvoiceId),
              eq(invoices.organizationId, params.organizationId),
              eq(invoices.status, "issued"),
            ),
          );
      }
      const deleted = await tx
        .delete(foundingOfferClaims)
        .where(
          and(
            eq(foundingOfferClaims.id, orgClaim.id),
            eq(foundingOfferClaims.status, "held"),
          ),
        )
        .returning({ id: foundingOfferClaims.id });
      if (deleted.length > 0) {
        await tx
          .update(foundingOfferPool)
          .set({
            heldCount: Math.max(0, pool.heldCount - 1),
            updatedAt: params.periodStart,
          })
          .where(eq(foundingOfferPool.id, 1));
      }
    }

    const pricing = calculateInvoiceBreakdown({
      outletCount: params.outletQuantity,
      applyFoundingDiscount,
      buyerStateCode: params.buyerStateCode,
      supplierStateCode: params.supplierStateCode,
    });

    const [latest] = await tx
      .select({ invoiceNumber: invoices.invoiceNumber })
      .from(invoices)
      .where(like(invoices.invoiceNumber, `${prefix}%`))
      .orderBy(desc(invoices.invoiceNumber))
      .limit(1);

    const lastSeq = latest ? Number(latest.invoiceNumber.slice(prefix.length)) || 0 : 0;
    const invoiceNumber = `${prefix}${String(lastSeq + 1).padStart(4, "0")}`;

    if (!subscription) {
      const [createdSub] = await tx
        .insert(subscriptions)
        .values({
          organizationId: params.organizationId,
          planCode: targetPlanCode,
          status: "incomplete",
          outletQuantity: params.outletQuantity,
          unitPricePaise: STANDARD_OUTLET_PAISE,
          foundingDiscountCyclesRemaining: applyFoundingDiscount ? FOUNDING_MAX_CYCLES : 0,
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
        subscriptionId: subscription.id,
        invoiceNumber,
        billingPeriodStart: params.periodStart,
        billingPeriodEnd: params.periodEnd,
        outletCount: params.outletQuantity,
        subtotalPaise: pricing.subtotalPaise,
        discountPaise: pricing.discountPaise,
        taxablePaise: pricing.taxablePaise,
        cgstPaise: pricing.cgstPaise,
        sgstPaise: pricing.sgstPaise,
        igstPaise: pricing.igstPaise,
        totalPaise: pricing.totalPaise,
        currency: "INR",
        couponCode: applyFoundingDiscount ? FOUNDING_COUPON_CODE : null,
        status: "issued" satisfies InvoiceStatus,
        dueAt: params.dueAt,
        lineItemsJson: pricing.lineItems,
      })
      .returning();

    if (reserveNewHold) {
      await tx.insert(foundingOfferClaims).values({
        organizationId: params.organizationId,
        status: "held",
        heldInvoiceId: invoice!.id,
        heldUntil: params.dueAt,
        claimedAt: params.periodStart,
      });
      await tx
        .update(foundingOfferPool)
        .set({
          heldCount: pool.heldCount + 1,
          updatedAt: params.periodStart,
        })
        .where(eq(foundingOfferPool.id, 1));
    } else if (keepExistingHold && orgClaim) {
      await tx
        .update(foundingOfferClaims)
        .set({
          heldInvoiceId: invoice!.id,
          heldUntil: params.dueAt,
        })
        .where(eq(foundingOfferClaims.id, orgClaim.id));
    }

    return { reused: false, subscription, invoice: invoice! };
  });
}

export async function voidInvoiceAndReleaseHoldTx(params: {
  organizationId: string;
  invoiceId: string;
  now?: Date;
}) {
  const db = getDb();
  const now = params.now ?? new Date();
  return db.transaction(async (tx) => {
    const locked = await ensureLockedPoolTx(tx, now);
    const pool = await releaseExpiredFoundingHoldsTx(tx, locked, now);

    const [inv] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, params.invoiceId), eq(invoices.organizationId, params.organizationId)))
      .limit(1)
      .for("update");

    if (!inv) {
      return { notFound: true as const };
    }
    if (inv.status === "paid") {
      throw new ConflictError("Paid invoices cannot be voided.");
    }

    let updatedInvoice = inv;
    if (inv.status !== "void") {
      const [voided] = await tx
        .update(invoices)
        .set({ status: "void" })
        .where(eq(invoices.id, inv.id))
        .returning();
      updatedInvoice = voided!;
    }

    const releasedClaims = await tx
      .delete(foundingOfferClaims)
      .where(
        and(
          eq(foundingOfferClaims.organizationId, params.organizationId),
          eq(foundingOfferClaims.heldInvoiceId, inv.id),
          eq(foundingOfferClaims.status, "held"),
        ),
      )
      .returning({ id: foundingOfferClaims.id });

    if (releasedClaims.length > 0) {
      await tx
        .update(foundingOfferPool)
        .set({
          heldCount: Math.max(0, pool.heldCount - releasedClaims.length),
          updatedAt: now,
        })
        .where(eq(foundingOfferPool.id, 1));
    }

    return {
      notFound: false as const,
      invoice: updatedInvoice,
      releasedHold: releasedClaims.length > 0,
    };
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

    const now = new Date();
    const lockedPool = await ensureLockedPoolTx(tx, now);
    const pool = await releaseExpiredFoundingHoldsTx(tx, lockedPool, now);

    const [inv] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, params.invoiceId), eq(invoices.organizationId, params.organizationId)))
      .limit(1)
      .for("update");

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

    const [updatedInvoice] = await tx
      .update(invoices)
      .set({ status: "paid", paidAt: now })
      .where(eq(invoices.id, inv.id))
      .returning();

    const [sub] = await tx
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.id, inv.subscriptionId))
      .limit(1)
      .for("update");

    const [org] = await tx
      .select({ foundingOfferClaimed: organizations.foundingOfferClaimed })
      .from(organizations)
      .where(eq(organizations.id, inv.organizationId))
      .limit(1);

    const appliedPlanCode = derivePlanCodeFromInvoice(inv);
    let nextCyclesRemaining = sub?.foundingDiscountCyclesRemaining ?? 0;
    if (appliedPlanCode === "founding_100") {
      if (sub && sub.foundingDiscountCyclesRemaining > 0) {
        nextCyclesRemaining = sub.foundingDiscountCyclesRemaining - 1;
      } else if (org && !org.foundingOfferClaimed) {
        nextCyclesRemaining = FOUNDING_MAX_CYCLES - 1;
      } else {
        nextCyclesRemaining = 0;
      }

      const [existingClaim] = await tx
        .select()
        .from(foundingOfferClaims)
        .where(eq(foundingOfferClaims.organizationId, inv.organizationId))
        .limit(1)
        .for("update");

      if (existingClaim?.status === "held") {
        await tx
          .update(foundingOfferClaims)
          .set({
            status: "paid",
            heldInvoiceId: null,
            heldUntil: null,
            paidAt: now,
          })
          .where(eq(foundingOfferClaims.id, existingClaim.id));

        await tx
          .update(foundingOfferPool)
          .set({
            heldCount: Math.max(0, pool.heldCount - 1),
            paidCount: pool.paidCount + 1,
            updatedAt: now,
          })
          .where(eq(foundingOfferPool.id, 1));
      } else if (!existingClaim) {
        await tx.insert(foundingOfferClaims).values({
          organizationId: inv.organizationId,
          status: "paid",
          heldInvoiceId: null,
          heldUntil: null,
          claimedAt: now,
          paidAt: now,
        });
        await tx
          .update(foundingOfferPool)
          .set({
            paidCount: pool.paidCount + 1,
            updatedAt: now,
          })
          .where(eq(foundingOfferPool.id, 1));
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
