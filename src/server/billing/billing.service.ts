import crypto from "node:crypto";
import type { invoices, subscriptions } from "@/db/schema/billing";
import type { BillingPlanCode, InvoiceStatus, SubscriptionStatus } from "@/db/schema/enums";
import { recordAudit } from "@/server/audit/audit.service";
import type { AuthContext } from "@/server/auth/auth.types";
import { hasOrgPermission, requireOrgPermission } from "@/server/auth/permissions";
import { invalidateSaarthiCache } from "@/server/availability/saarthi.cache";
import { recordSaarthiSyncForOutlet } from "@/server/availability/saarthi.service";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import {
  countOutletsInOrg,
  createSubscriptionAndInvoiceTx,
  findInvoiceByIdInOrg,
  findInvoiceByNumber,
  findOrgBillingProfile,
  findSubscriptionByOrgId,
  listInvoicesByOrgId,
  listOutletIdsInOrg,
  markSubscriptionExpiredIfElapsed,
  reconcileExpiredHoldsAndGetPool,
  recordFailedPaymentAndMarkPastDueTx,
  settleInvoiceAndRecordEventTx,
  voidInvoiceAndReleaseHoldTx,
} from "./billing.repository";
import {
  cashfreeWebhookSchema,
  type CheckoutInput,
} from "./billing.validation";
import { getPaymentGatewayAdapter, getPaymentGatewayProvider } from "./gateway.adapter";
import {
  calculateInvoiceBreakdown,
  FOUNDING_COUPON_CODE,
  FOUNDING_MAX_CYCLES,
  getSupplierGstStateCode,
  INVOICE_DUE_WINDOW_MS,
  resolveBuyerGstStateCode,
  type InvoicePricingBreakdown,
} from "./pricing";

export interface SafeSubscriptionDto {
  id: string;
  planCode: BillingPlanCode;
  status: SubscriptionStatus;
  outletQuantity: number;
  unitPricePaise: number;
  foundingDiscountCyclesRemaining: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  gatewayProvider: "cashfree" | "mock";
}

export interface SafeInvoiceDto {
  id: string;
  invoiceNumber: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  outletCount: number;
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  currency: string;
  couponCode: string | null;
  status: InvoiceStatus;
  dueAt: string | null;
  paidAt: string | null;
  lineItems: typeof invoices.$inferSelect.lineItemsJson;
  createdAt: string;
}

export interface BillingSummaryDto {
  canManageBilling: boolean;
  gatewayProvider: "cashfree" | "mock";
  foundingOfferClaimed: boolean;
  foundingOfferEligible: boolean;
  foundingCyclesRemaining: number;
  autoCouponCode: string | null;
  foundingPlacesRemaining: number;
  foundingPlacesTaken: number;
  foundingMaxPlaces: number;
  outletCount: number;
  subscription: SafeSubscriptionDto | null;
  currentEstimate: InvoicePricingBreakdown;
  invoices: SafeInvoiceDto[];
}

function toSafeSubscription(row: typeof subscriptions.$inferSelect): SafeSubscriptionDto {
  return {
    id: row.id,
    planCode: row.planCode,
    status: row.status,
    outletQuantity: row.outletQuantity,
    unitPricePaise: row.unitPricePaise,
    foundingDiscountCyclesRemaining: row.foundingDiscountCyclesRemaining,
    currentPeriodStart: row.currentPeriodStart.toISOString(),
    currentPeriodEnd: row.currentPeriodEnd.toISOString(),
    gatewayProvider: row.gatewayProvider,
  };
}

function toSafeInvoice(row: typeof invoices.$inferSelect): SafeInvoiceDto {
  return {
    id: row.id,
    invoiceNumber: row.invoiceNumber,
    billingPeriodStart: row.billingPeriodStart.toISOString(),
    billingPeriodEnd: row.billingPeriodEnd.toISOString(),
    outletCount: row.outletCount,
    subtotalPaise: row.subtotalPaise,
    discountPaise: row.discountPaise,
    taxablePaise: row.taxablePaise,
    cgstPaise: row.cgstPaise,
    sgstPaise: row.sgstPaise,
    igstPaise: row.igstPaise,
    totalPaise: row.totalPaise,
    currency: row.currency,
    couponCode: row.couponCode ?? null,
    status: row.status,
    dueAt: row.dueAt ? row.dueAt.toISOString() : null,
    paidAt: row.paidAt ? row.paidAt.toISOString() : null,
    lineItems: row.lineItemsJson,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function syncOrgSaarthiEntitlement(organizationId: string): Promise<void> {
  const outletIds = await listOutletIdsInOrg(organizationId);
  await invalidateSaarthiCache();
  await Promise.all(
    outletIds.map(async (outletId) => {
      try {
        await recordSaarthiSyncForOutlet({
          outletId,
          syncType: "eligibility_change",
        });
      } catch (err) {
        await invalidateSaarthiCache(outletId);
        if (process.env.NODE_ENV !== "test") {
          console.warn(
            "[saarthi-billing-sync] skipped:",
            err instanceof Error ? err.message : "unknown error",
          );
        }
      }
    }),
  );
}

async function reconcileSubscriptionExpiry(
  subscription: typeof subscriptions.$inferSelect | null,
  now = new Date(),
): Promise<typeof subscriptions.$inferSelect | null> {
  if (!subscription) return null;
  if (
    (subscription.status === "active" || subscription.status === "trialing") &&
    subscription.currentPeriodEnd.getTime() <= now.getTime()
  ) {
    const expiredRow = await markSubscriptionExpiredIfElapsed(subscription.id, now);
    await syncOrgSaarthiEntitlement(subscription.organizationId);
    return expiredRow ?? { ...subscription, status: "expired", updatedAt: now };
  }
  return subscription;
}

export async function getBillingSummary(ctx: AuthContext): Promise<BillingSummaryDto> {
  const org = requireOrgPermission(ctx, "billing:read");
  const canManageBilling = hasOrgPermission(ctx, "billing:manage");

  const now = new Date();
  const { pool, orgClaimStatus } = await reconcileExpiredHoldsAndGetPool(org.id, now);

  const [rawSubscription, invoiceRows, outletCount, profile] = await Promise.all([
    findSubscriptionByOrgId(org.id),
    listInvoicesByOrgId(org.id, 25),
    countOutletsInOrg(org.id),
    findOrgBillingProfile(org.id),
  ]);
  const subscription = await reconcileSubscriptionExpiry(rawSubscription, now);

  const effectiveOutlets = Math.max(1, outletCount);
  const foundingClaimed = profile.organization?.foundingOfferClaimed ?? org.foundingOfferClaimed;

  let foundingCyclesRemaining = 0;
  let foundingOfferEligible = false;

  if (foundingClaimed || orgClaimStatus === "paid") {
    foundingCyclesRemaining = subscription?.foundingDiscountCyclesRemaining ?? 0;
    foundingOfferEligible = foundingCyclesRemaining > 0;
  } else if (orgClaimStatus === "held" || pool.placesRemaining > 0) {
    foundingCyclesRemaining = subscription
      ? Math.max(subscription.foundingDiscountCyclesRemaining, FOUNDING_MAX_CYCLES)
      : FOUNDING_MAX_CYCLES;
    foundingOfferEligible = true;
  }

  const autoCouponCode = foundingOfferEligible ? FOUNDING_COUPON_CODE : null;

  const buyerStateCode = resolveBuyerGstStateCode({
    gstin: profile.primaryEntity?.gstin,
    outletState: profile.primaryOutletState,
  });

  const currentEstimate = calculateInvoiceBreakdown({
    outletCount: effectiveOutlets,
    applyFoundingDiscount: foundingOfferEligible,
    buyerStateCode,
  });

  return {
    canManageBilling,
    gatewayProvider: getPaymentGatewayProvider(),
    foundingOfferClaimed: foundingClaimed,
    foundingOfferEligible,
    foundingCyclesRemaining,
    autoCouponCode,
    foundingPlacesRemaining: pool.placesRemaining,
    foundingPlacesTaken: pool.heldCount + pool.paidCount,
    foundingMaxPlaces: pool.maxPlaces,
    outletCount,
    subscription: subscription ? toSafeSubscription(subscription) : null,
    currentEstimate,
    invoices: invoiceRows.map(toSafeInvoice),
  };
}

export async function createCheckoutOrRenew(
  ctx: AuthContext,
  input: CheckoutInput,
  meta: { ipAddress: string | null },
) {
  const org = requireOrgPermission(ctx, "billing:manage");

  const [rawSub, actualOutletCount, profile] = await Promise.all([
    findSubscriptionByOrgId(org.id),
    countOutletsInOrg(org.id),
    findOrgBillingProfile(org.id),
  ]);
  const now = new Date();
  const existingSub = await reconcileSubscriptionExpiry(rawSub, now);

  // Every outlet in the organization goes live on Saarthi once the plan is active,
  // so checkout may pay ahead for more outlets but never for fewer than exist.
  const billableOutletCount = Math.max(1, actualOutletCount);
  if (input.outletCount !== undefined && input.outletCount < billableOutletCount) {
    throw new ValidationError(
      `Your organization has ${billableOutletCount} outlets. Checkout must cover all of them.`,
      { outletCount: `Must be at least ${billableOutletCount}.` },
    );
  }
  const outletQuantity = input.outletCount ?? billableOutletCount;

  const buyerStateCode = resolveBuyerGstStateCode({
    gstin: profile.primaryEntity?.gstin,
    outletState: profile.primaryOutletState,
  });

  const periodStart = now;
  const periodEnd = new Date(periodStart.getTime() + 30 * 24 * 60 * 60 * 1000);
  const dueAt = new Date(periodStart.getTime() + INVOICE_DUE_WINDOW_MS);
  const adapter = getPaymentGatewayAdapter();

  const txResult = await createSubscriptionAndInvoiceTx({
    organizationId: org.id,
    outletQuantity,
    requestFoundingOffer: input.claimFoundingOffer !== false,
    buyerStateCode,
    supplierStateCode: getSupplierGstStateCode(),
    periodStart,
    periodEnd,
    dueAt,
    gatewayProvider: adapter.provider,
    gatewaySubscriptionId: existingSub?.gatewaySubscriptionId ?? null,
  });

  if (txResult.reused) {
    return {
      reused: true,
      mode: "pending" as const,
      paymentSessionId: null,
      gatewayOrderId: txResult.invoice.invoiceNumber,
      subscription: toSafeSubscription(txResult.subscription),
      invoice: toSafeInvoice(txResult.invoice),
    };
  }

  const { subscription, invoice } = txResult;

  const paymentResult = await adapter.createInvoicePayment({
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    organizationId: org.id,
    amountPaise: invoice.totalPaise,
    customerName: ctx.user.name,
    customerEmail: ctx.user.email,
    customerMobile: ctx.user.mobile,
  });

  let finalInvoice = invoice;
  let finalSubscription = subscription;

  if (paymentResult.mode === "settled") {
    const settled = await settleInvoiceAndRecordEventTx({
      organizationId: org.id,
      invoiceId: invoice.id,
      gatewayProvider: adapter.provider,
      gatewayEventId: paymentResult.eventId ?? `settled_${invoice.id}_${crypto.randomUUID()}`,
      eventType: "PAYMENT_SUCCESS_LOCAL",
      amountPaise: invoice.totalPaise,
      rawPayloadSanitized: {
        orderId: paymentResult.gatewayOrderId,
        mode: "mock",
        invoiceNumber: invoice.invoiceNumber,
      },
    });
    if (!settled.deduplicated) {
      finalInvoice = settled.invoice;
      finalSubscription = settled.subscription;
    }
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "billing.checkout",
    resourceType: "invoice",
    resourceId: finalInvoice.id,
    metadata: {
      invoiceNumber: finalInvoice.invoiceNumber,
      couponCode: finalInvoice.couponCode,
      totalPaise: finalInvoice.totalPaise,
      status: finalInvoice.status,
      provider: adapter.provider,
    },
    ipAddress: meta.ipAddress,
  });

  await syncOrgSaarthiEntitlement(org.id);

  return {
    reused: false,
    mode: paymentResult.mode,
    paymentSessionId: paymentResult.paymentSessionId ?? null,
    gatewayOrderId: paymentResult.gatewayOrderId,
    subscription: toSafeSubscription(finalSubscription),
    invoice: toSafeInvoice(finalInvoice),
  };
}

export async function payInvoice(
  ctx: AuthContext,
  invoiceId: string,
  meta: { ipAddress: string | null },
) {
  const org = requireOrgPermission(ctx, "billing:manage");
  await reconcileExpiredHoldsAndGetPool(org.id);

  const invoice = await findInvoiceByIdInOrg(org.id, invoiceId);
  if (!invoice) {
    throw new NotFoundError("Invoice not found.");
  }
  if (invoice.status === "paid") {
    throw new ConflictError("This invoice has already been paid.");
  }
  if (invoice.status === "void") {
    throw new ConflictError("Void invoices cannot be paid.");
  }

  const adapter = getPaymentGatewayAdapter();
  const paymentResult = await adapter.createInvoicePayment({
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    organizationId: org.id,
    amountPaise: invoice.totalPaise,
    customerName: ctx.user.name,
    customerEmail: ctx.user.email,
    customerMobile: ctx.user.mobile,
  });

  let updatedInvoice = invoice;
  let updatedSub = await reconcileSubscriptionExpiry(await findSubscriptionByOrgId(org.id));

  if (paymentResult.mode === "settled") {
    const settled = await settleInvoiceAndRecordEventTx({
      organizationId: org.id,
      invoiceId: invoice.id,
      gatewayProvider: adapter.provider,
      gatewayEventId: paymentResult.eventId ?? `pay_${invoice.id}_${crypto.randomUUID()}`,
      eventType: "INVOICE_SETTLED_LOCAL",
      amountPaise: invoice.totalPaise,
      rawPayloadSanitized: {
        orderId: paymentResult.gatewayOrderId,
        invoiceNumber: invoice.invoiceNumber,
      },
    });
    if (!settled.deduplicated) {
      updatedInvoice = settled.invoice;
      updatedSub = settled.subscription;
    }
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "billing.invoice.pay",
    resourceType: "invoice",
    resourceId: updatedInvoice.id,
    metadata: {
      invoiceNumber: updatedInvoice.invoiceNumber,
      status: updatedInvoice.status,
      totalPaise: updatedInvoice.totalPaise,
    },
    ipAddress: meta.ipAddress,
  });

  await syncOrgSaarthiEntitlement(org.id);

  return {
    mode: paymentResult.mode,
    paymentSessionId: paymentResult.paymentSessionId ?? null,
    invoice: toSafeInvoice(updatedInvoice),
    subscription: updatedSub ? toSafeSubscription(updatedSub) : null,
  };
}

export async function voidInvoice(
  ctx: AuthContext,
  invoiceId: string,
  meta: { ipAddress: string | null },
) {
  const org = requireOrgPermission(ctx, "billing:manage");
  const result = await voidInvoiceAndReleaseHoldTx({
    organizationId: org.id,
    invoiceId,
  });
  if (result.notFound) {
    throw new NotFoundError("Invoice not found.");
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "billing.invoice.void",
    resourceType: "invoice",
    resourceId: result.invoice.id,
    metadata: {
      invoiceNumber: result.invoice.invoiceNumber,
      releasedHold: result.releasedHold,
    },
    ipAddress: meta.ipAddress,
  });

  await syncOrgSaarthiEntitlement(org.id);

  return {
    invoice: toSafeInvoice(result.invoice),
    releasedHold: result.releasedHold,
  };
}

export async function processCashfreeWebhook(params: {
  rawBody: string;
  headers: Headers;
  ipAddress: string | null;
}) {
  const adapter = getPaymentGatewayAdapter();
  if (!adapter.verifyWebhookSignature({ rawBody: params.rawBody, headers: params.headers })) {
    throw new UnauthorizedError("Invalid webhook signature.");
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(params.rawBody);
  } catch {
    throw new ValidationError("Malformed JSON webhook body.");
  }

  const payload = parseWithSchema(cashfreeWebhookSchema, rawJson);
  const orderId = payload.data.order.order_id;
  const invoice = await findInvoiceByNumber(orderId);
  if (!invoice) {
    throw new NotFoundError("Referenced invoice not found.");
  }

  const cfPaymentId = payload.data.payment?.cf_payment_id
    ? String(payload.data.payment.cf_payment_id)
    : null;
  // Only signed content may form the dedup key: an unsigned header would let a captured
  // webhook be replayed under a fresh key.
  const gatewayEventId =
    payload.event_id ??
    `sha256:${crypto.createHash("sha256").update(params.rawBody).digest("hex")}`;

  const sanitizedPayload = {
    type: payload.type,
    order_id: orderId,
    payment_status: payload.data.payment?.payment_status ?? null,
    cf_payment_id: cfPaymentId,
  };

  const paymentStatus = (payload.data.payment?.payment_status ?? "").toUpperCase();
  const isSuccess =
    payload.type === "PAYMENT_SUCCESS_WEBHOOK" || paymentStatus === "SUCCESS";
  const isFailure =
    payload.type === "PAYMENT_FAILED_WEBHOOK" ||
    paymentStatus === "FAILED" ||
    paymentStatus === "USER_DROPPED";

  if (isSuccess) {
    const settled = await settleInvoiceAndRecordEventTx({
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
      gatewayProvider: adapter.provider,
      gatewayEventId,
      eventType: payload.type,
      amountPaise: invoice.totalPaise,
      rawPayloadSanitized: sanitizedPayload,
    });

    if (settled.deduplicated) {
      return { deduplicated: true, invoiceNumber: invoice.invoiceNumber };
    }

    await recordAudit({
      organizationId: invoice.organizationId,
      actorUserId: null,
      actorRole: "gateway_webhook",
      action: "billing.webhook.paid",
      resourceType: "invoice",
      resourceId: invoice.id,
      metadata: {
        invoiceNumber: invoice.invoiceNumber,
        gatewayEventId,
      },
      ipAddress: params.ipAddress,
    });

    await syncOrgSaarthiEntitlement(invoice.organizationId);
    return {
      deduplicated: false,
      status: "paid",
      invoiceNumber: invoice.invoiceNumber,
    };
  }

  if (isFailure) {
    const failed = await recordFailedPaymentAndMarkPastDueTx({
      organizationId: invoice.organizationId,
      invoiceId: invoice.id,
      subscriptionId: invoice.subscriptionId,
      gatewayProvider: adapter.provider,
      gatewayEventId,
      eventType: payload.type,
      amountPaise: invoice.totalPaise,
      rawPayloadSanitized: sanitizedPayload,
    });

    if (failed.deduplicated) {
      return { deduplicated: true, invoiceNumber: invoice.invoiceNumber };
    }

    await recordAudit({
      organizationId: invoice.organizationId,
      actorUserId: null,
      actorRole: "gateway_webhook",
      action: "billing.webhook.failed",
      resourceType: "invoice",
      resourceId: invoice.id,
      metadata: {
        invoiceNumber: invoice.invoiceNumber,
        gatewayEventId,
      },
      ipAddress: params.ipAddress,
    });

    await syncOrgSaarthiEntitlement(invoice.organizationId);
    return {
      deduplicated: false,
      status: "past_due",
      invoiceNumber: invoice.invoiceNumber,
    };
  }

  return { deduplicated: false, ignored: true, type: payload.type };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInrPaise(paise: number): string {
  const hasPaise = paise % 100 !== 0;
  return (
    "₹" +
    (paise / 100).toLocaleString("en-IN", {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: 2,
    })
  );
}

function formatIndianDate(d: Date): string {
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export async function getInvoiceReceiptHtml(
  ctx: AuthContext,
  invoiceId: string,
): Promise<{ filename: string; html: string }> {
  const org = requireOrgPermission(ctx, "billing:read");
  const [invoice, profile] = await Promise.all([
    findInvoiceByIdInOrg(org.id, invoiceId),
    findOrgBillingProfile(org.id),
  ]);

  if (!invoice) {
    throw new NotFoundError("Invoice not found.");
  }

  const buyerName = escapeHtml(profile.primaryEntity?.legalName ?? org.name);
  const buyerGstin = escapeHtml(profile.primaryEntity?.gstin ?? "Unregistered / Exempt");
  const invNumber = escapeHtml(invoice.invoiceNumber);
  const statusLabel = escapeHtml(invoice.status.toUpperCase());
  const couponCode =
    invoice.discountPaise > 0
      ? escapeHtml(invoice.couponCode ?? FOUNDING_COUPON_CODE)
      : null;

  const rowsHtml = invoice.lineItemsJson
    .map(
      (item) => `
      <tr>
        <td>${escapeHtml(item.description)}</td>
        <td class="num">${item.quantity}</td>
        <td class="num">${escapeHtml(formatInrPaise(item.unitPricePaise))}</td>
        <td class="num">${escapeHtml(formatInrPaise(item.discountPaise))}</td>
        <td class="num">${escapeHtml(formatInrPaise(item.taxablePaise))}</td>
      </tr>`,
    )
    .join("");

  const discountSummaryRow = couponCode
    ? `<tr style="color: #0f766e; font-weight: 600;"><td colspan="4" class="num">Coupon ${couponCode} applied</td><td class="num">−${escapeHtml(formatInrPaise(invoice.discountPaise))}</td></tr>`
    : "";

  const taxRows =
    invoice.igstPaise > 0
      ? `<tr><td colspan="4" class="num">IGST (18%)</td><td class="num">${escapeHtml(formatInrPaise(invoice.igstPaise))}</td></tr>`
      : `<tr><td colspan="4" class="num">CGST (9%)</td><td class="num">${escapeHtml(formatInrPaise(invoice.cgstPaise))}</td></tr>
         <tr><td colspan="4" class="num">SGST (9%)</td><td class="num">${escapeHtml(formatInrPaise(invoice.sgstPaise))}</td></tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Tax Invoice ${invNumber} · Petrol Partner</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #0f172a; margin: 32px auto; max-width: 780px; padding: 0 20px; line-height: 1.45; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 20px; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #e2e8f0; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
    .box { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 8px; text-align: left; }
    th { font-size: 12px; text-transform: uppercase; color: #475569; }
    .num { text-align: right; white-space: nowrap; }
    .total { font-size: 16px; font-weight: 700; background: #f8fafc; }
    .foot { margin-top: 28px; font-size: 12.5px; color: #475569; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <h1 style="margin: 0 0 4px; font-size: 22px;">Tax Invoice</h1>
      <div><strong>${invNumber}</strong></div>
      <div style="font-size: 13px; color: #475569;">Issued: ${escapeHtml(formatIndianDate(invoice.createdAt))}</div>
    </div>
    <div style="text-align: right;">
      <span class="badge">${statusLabel}</span>
      <div style="font-size: 13px; color: #475569; margin-top: 6px;">Period: ${escapeHtml(formatIndianDate(invoice.billingPeriodStart))} – ${escapeHtml(formatIndianDate(invoice.billingPeriodEnd))}</div>
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <div style="font-size: 12px; color: #475569; text-transform: uppercase; margin-bottom: 4px;">Supplier</div>
      <strong>VorldX Technologies · Petrol Partner</strong>
      <div>Supplier State Code: 09 (Uttar Pradesh)</div>
      <div>SAC: 998314 (SaaS Subscription)</div>
    </div>
    <div class="box">
      <div style="font-size: 12px; color: #475569; text-transform: uppercase; margin-bottom: 4px;">Billed to</div>
      <strong>${buyerName}</strong>
      <div>GSTIN: ${buyerGstin}</div>
      <div>Outlets covered: ${invoice.outletCount}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th class="num">Qty</th>
        <th class="num">Unit Rate</th>
        <th class="num">Discount</th>
        <th class="num">Taxable</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      <tr><td colspan="4" class="num">Subtotal</td><td class="num">${escapeHtml(formatInrPaise(invoice.subtotalPaise))}</td></tr>
      ${discountSummaryRow}
      <tr><td colspan="4" class="num">Taxable Value</td><td class="num">${escapeHtml(formatInrPaise(invoice.taxablePaise))}</td></tr>
      ${taxRows}
      <tr class="total"><td colspan="4" class="num">Total (${escapeHtml(invoice.currency)})</td><td class="num">${escapeHtml(formatInrPaise(invoice.totalPaise))}</td></tr>
    </tbody>
  </table>
  <p class="foot">Computer-generated GST tax invoice. Use your browser Print dialog (Ctrl+P / Cmd+P) to save as PDF.</p>
</body>
</html>`;

  return { filename: `${invoice.invoiceNumber}.html`, html };
}
