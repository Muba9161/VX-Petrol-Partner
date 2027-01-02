import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  BillingGateway,
  BillingPlanCode,
  InvoiceStatus,
  MembershipRole,
  MembershipStatus,
  SubscriptionStatus,
} from "@/db/schema/enums";
import type { InvoiceLineItem } from "@/db/schema/billing";
import { evaluateSaarthiEligibilityForOutlet } from "@/server/availability/eligibility.service";
import {
  setPaymentGatewayAdapter,
  signWebhookPayload,
  type PaymentGatewayAdapter,
} from "@/server/billing/gateway.adapter";
import {
  calculateInvoiceBreakdown,
  derivePlanCodeFromInvoice,
  FOUNDING_COUPON_CODE,
  FOUNDING_MAX_CYCLES,
  FOUNDING_MAX_PLACES,
  STANDARD_OUTLET_PAISE,
} from "@/server/billing/pricing";
import { ConflictError } from "@/server/lib/http";
import { signSessionJwt } from "@/server/auth/jwt";
import { resetServerEnvCache } from "@/server/config/env";
import { hashToken } from "@/server/lib/crypto";

const mem = {
  users: [] as {
    id: string;
    name: string;
    email: string | null;
    mobile: string;
    passwordHash: string | null;
    systemRole: "USER" | "VORLDX_ADMIN" | "COMPLIANCE_REVIEWER";
    emailVerifiedAt: Date | null;
    mobileVerifiedAt: Date | null;
    status: "active" | "suspended";
    createdAt: Date;
    updatedAt: Date;
  }[],
  orgs: [] as {
    id: string;
    ownerUserId: string;
    name: string;
    status: "active" | "suspended";
    foundingOfferClaimed: boolean;
    createdAt: Date;
    updatedAt: Date;
  }[],
  entities: [] as {
    id: string;
    organizationId: string;
    legalName: string;
    entityType: "proprietorship" | "partnership" | "llp" | "pvt_ltd" | "public_ltd";
    panEncrypted: string;
    panMasked: string;
    panHash: string;
    gstin: string | null;
    createdAt: Date;
    updatedAt: Date;
  }[],
  outlets: [] as {
    id: string;
    organizationId: string;
    name: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    latitude: number | null;
    longitude: number | null;
    hours: string;
    isOpen: boolean;
    saarthiVisibilityEnabled: boolean;
    verificationStatus: "unverified" | "in_review" | "verified" | "action_required";
    omcBrand: string;
    fuels: ("petrol" | "diesel")[];
    facilities: string[];
    updatedAt: Date;
  }[],
  memberships: [] as {
    id: string;
    organizationId: string;
    userId: string;
    outletId: string | null;
    role: MembershipRole;
    status: MembershipStatus;
    createdAt: Date;
    updatedAt: Date;
  }[],
  sessions: [] as {
    id: string;
    userId: string;
    tokenJti: string;
    userAgent: string | null;
    ipAddress: string | null;
    expiresAt: Date;
    revokedAt: Date | null;
    createdAt: Date;
  }[],
  subscriptions: [] as {
    id: string;
    organizationId: string;
    planCode: BillingPlanCode;
    status: SubscriptionStatus;
    outletQuantity: number;
    unitPricePaise: number;
    foundingDiscountCyclesRemaining: number;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    gatewayProvider: BillingGateway;
    gatewaySubscriptionId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }[],
  invoices: [] as {
    id: string;
    organizationId: string;
    subscriptionId: string;
    invoiceNumber: string;
    billingPeriodStart: Date;
    billingPeriodEnd: Date;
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
    dueAt: Date | null;
    paidAt: Date | null;
    lineItemsJson: InvoiceLineItem[];
    createdAt: Date;
  }[],
  foundingClaims: [] as {
    id: string;
    organizationId: string;
    status: "held" | "paid";
    heldInvoiceId: string | null;
    heldUntil: Date | null;
    claimedAt: Date;
    paidAt: Date | null;
  }[],
  foundingPool: { maxPlaces: FOUNDING_MAX_PLACES, heldCount: 0, paidCount: 0 },
  paymentEvents: [] as {
    id: string;
    organizationId: string;
    invoiceId: string | null;
    gatewayProvider: BillingGateway;
    gatewayEventId: string;
    eventType: string;
    amountPaise: number;
    status: string;
    rawPayloadSanitized: Record<string, unknown>;
    createdAt: Date;
  }[],
  redis: new Map<string, string>(),
  syncCalls: [] as { outletId: string; syncType: string }[],
};

function resetMem() {
  mem.users.length = 0;
  mem.orgs.length = 0;
  mem.entities.length = 0;
  mem.outlets.length = 0;
  mem.memberships.length = 0;
  mem.sessions.length = 0;
  mem.subscriptions.length = 0;
  mem.invoices.length = 0;
  mem.foundingClaims.length = 0;
  mem.foundingPool = { maxPlaces: FOUNDING_MAX_PLACES, heldCount: 0, paidCount: 0 };
  mem.paymentEvents.length = 0;
  mem.redis.clear();
  mem.syncCalls.length = 0;
  setPaymentGatewayAdapter(null);
}

vi.mock("@/server/redis/client", () => ({
  getRedis: () => ({
    async get(key: string) {
      return mem.redis.get(key) ?? null;
    },
    async set(key: string, val: string) {
      mem.redis.set(key, val);
      return "OK";
    },
    async del(...keys: string[]) {
      let n = 0;
      for (const k of keys) {
        if (mem.redis.delete(k)) n += 1;
      }
      return n;
    },
  }),
}));

vi.mock("@/server/auth/auth.repository", () => ({
  findSessionByJti: async (jti: string) =>
    mem.sessions.find((s) => s.tokenJti === jti) ?? null,
  findUserById: async (userId: string) =>
    mem.users.find((u) => u.id === userId) ?? null,
  loadUserTenantContext: async (userId: string) => {
    const memberships = mem.memberships.filter((m) => m.userId === userId);
    const orgId = memberships[0]?.organizationId;
    const organization = mem.orgs.find((o) => o.id === orgId) ?? null;
    return { memberships, organization };
  },
}));

vi.mock("@/server/audit/audit.service", () => ({
  recordAudit: async () => undefined,
}));

vi.mock("@/server/availability/saarthi.service", () => ({
  recordSaarthiSyncForOutlet: async (params: { outletId: string; syncType: string }) => {
    mem.syncCalls.push(params);
    return { eligible: true, payloadSnapshot: null };
  },
}));

function reconcileMemExpiredHolds(now = new Date()) {
  for (const inv of mem.invoices) {
    if (inv.status === "issued" && inv.dueAt && inv.dueAt.getTime() <= now.getTime()) {
      inv.status = "void";
    }
  }
  const toRelease = mem.foundingClaims.filter(
    (c) =>
      c.status === "held" &&
      ((c.heldUntil && c.heldUntil.getTime() <= now.getTime()) ||
        (c.heldInvoiceId && mem.invoices.find((i) => i.id === c.heldInvoiceId)?.status === "void")),
  );
  for (const rel of toRelease) {
    const idx = mem.foundingClaims.indexOf(rel);
    if (idx !== -1) {
      mem.foundingClaims.splice(idx, 1);
      mem.foundingPool.heldCount = Math.max(0, mem.foundingPool.heldCount - 1);
    }
  }
}

vi.mock("@/server/billing/billing.repository", () => ({
  findSubscriptionByOrgId: async (orgId: string) =>
    mem.subscriptions.find((s) => s.organizationId === orgId) ?? null,
  markSubscriptionExpiredIfElapsed: async (subId: string, now = new Date()) => {
    const sub = mem.subscriptions.find(
      (s) =>
        s.id === subId &&
        (s.status === "active" || s.status === "trialing") &&
        s.currentPeriodEnd.getTime() <= now.getTime(),
    );
    if (!sub) return null;
    sub.status = "expired";
    sub.updatedAt = now;
    return sub;
  },
  reconcileExpiredHoldsAndGetPool: async (orgId: string, now = new Date()) => {
    reconcileMemExpiredHolds(now);
    const claim = mem.foundingClaims.find((c) => c.organizationId === orgId);
    return {
      pool: {
        ...mem.foundingPool,
        placesRemaining: Math.max(
          0,
          mem.foundingPool.maxPlaces - mem.foundingPool.heldCount - mem.foundingPool.paidCount,
        ),
      },
      orgClaimStatus: claim?.status ?? null,
    };
  },
  listInvoicesByOrgId: async (orgId: string, limit = 25) =>
    mem.invoices
      .filter((i) => i.organizationId === orgId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit),
  findInvoiceByIdInOrg: async (orgId: string, invoiceId: string) =>
    mem.invoices.find((i) => i.id === invoiceId && i.organizationId === orgId) ?? null,
  findInvoiceByNumber: async (invoiceNumber: string) =>
    mem.invoices.find((i) => i.invoiceNumber === invoiceNumber) ?? null,
  countOutletsInOrg: async (orgId: string) =>
    mem.outlets.filter((o) => o.organizationId === orgId).length,
  listOutletIdsInOrg: async (orgId: string) =>
    mem.outlets.filter((o) => o.organizationId === orgId).map((o) => o.id),
  findOrgBillingProfile: async (orgId: string) => ({
    organization: mem.orgs.find((o) => o.id === orgId) ?? null,
    primaryEntity: mem.entities.find((e) => e.organizationId === orgId) ?? null,
    primaryOutletState: mem.outlets.find((o) => o.organizationId === orgId)?.state ?? null,
  }),
  createSubscriptionAndInvoiceTx: async (params: {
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
  }) => {
    reconcileMemExpiredHolds(params.periodStart);
    const org = mem.orgs.find((o) => o.id === params.organizationId);
    let sub = mem.subscriptions.find((s) => s.organizationId === params.organizationId);
    const claim = mem.foundingClaims.find((c) => c.organizationId === params.organizationId);
    const alreadyPaid = Boolean(org?.foundingOfferClaimed || claim?.status === "paid");

    let applyFoundingDiscount = false;
    let reserveNewHold = false;
    let keepExistingHold = false;
    let releaseExistingHold = false;

    if (alreadyPaid) {
      applyFoundingDiscount =
        (sub?.foundingDiscountCyclesRemaining ?? 0) > 0 && params.requestFoundingOffer;
    } else if (claim?.status === "held") {
      if (params.requestFoundingOffer) {
        applyFoundingDiscount = true;
        keepExistingHold = true;
      } else {
        applyFoundingDiscount = false;
        releaseExistingHold = true;
      }
    } else if (
      params.requestFoundingOffer &&
      mem.foundingPool.heldCount + mem.foundingPool.paidCount < mem.foundingPool.maxPlaces
    ) {
      applyFoundingDiscount = true;
      reserveNewHold = true;
    }

    const targetPlanCode: BillingPlanCode = applyFoundingDiscount ? "founding_100" : "standard";
    if (sub && !releaseExistingHold) {
      const reusable = mem.invoices.find(
        (inv) =>
          inv.organizationId === params.organizationId &&
          inv.status === "issued" &&
          inv.outletCount === params.outletQuantity &&
          derivePlanCodeFromInvoice(inv) === targetPlanCode &&
          inv.billingPeriodEnd.getTime() > params.periodStart.getTime() &&
          (!inv.dueAt || inv.dueAt.getTime() > params.periodStart.getTime()),
      );
      if (reusable) return { reused: true, subscription: sub, invoice: reusable };
    }

    if (keepExistingHold && claim?.heldInvoiceId) {
      const oldInv = mem.invoices.find((i) => i.id === claim.heldInvoiceId && i.status === "issued");
      if (oldInv) oldInv.status = "void";
    }
    if (releaseExistingHold && claim) {
      if (claim.heldInvoiceId) {
        const oldInv = mem.invoices.find((i) => i.id === claim.heldInvoiceId && i.status === "issued");
        if (oldInv) oldInv.status = "void";
      }
      mem.foundingClaims.splice(mem.foundingClaims.indexOf(claim), 1);
      mem.foundingPool.heldCount = Math.max(0, mem.foundingPool.heldCount - 1);
    }

    const pricing = calculateInvoiceBreakdown({
      outletCount: params.outletQuantity,
      applyFoundingDiscount,
      buyerStateCode: params.buyerStateCode,
      supplierStateCode: params.supplierStateCode,
    });

    const now = new Date();
    const year = params.periodStart.getUTCFullYear();
    const prefix = `VX-INV-${year}-`;
    const seq = mem.invoices.filter((i) => i.invoiceNumber.startsWith(prefix)).length + 1;
    const invoiceNumber = `${prefix}${String(seq).padStart(4, "0")}`;

    if (!sub) {
      sub = {
        id: crypto.randomUUID(),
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
        createdAt: now,
        updatedAt: now,
      };
      mem.subscriptions.push(sub);
    }

    const invoice = {
      id: crypto.randomUUID(),
      organizationId: params.organizationId,
      subscriptionId: sub.id,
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
      status: "issued" as InvoiceStatus,
      dueAt: params.dueAt,
      paidAt: null,
      lineItemsJson: pricing.lineItems,
      createdAt: now,
    };
    mem.invoices.push(invoice);

    if (reserveNewHold) {
      mem.foundingClaims.push({
        id: crypto.randomUUID(),
        organizationId: params.organizationId,
        status: "held",
        heldInvoiceId: invoice.id,
        heldUntil: params.dueAt,
        claimedAt: params.periodStart,
        paidAt: null,
      });
      mem.foundingPool.heldCount += 1;
    } else if (keepExistingHold && claim) {
      claim.heldInvoiceId = invoice.id;
      claim.heldUntil = params.dueAt;
    }

    return { reused: false, subscription: sub, invoice };
  },
  voidInvoiceAndReleaseHoldTx: async (params: {
    organizationId: string;
    invoiceId: string;
    now?: Date;
  }) => {
    const now = params.now ?? new Date();
    reconcileMemExpiredHolds(now);
    const inv = mem.invoices.find(
      (i) => i.id === params.invoiceId && i.organizationId === params.organizationId,
    );
    if (!inv) return { notFound: true as const };
    if (inv.status === "paid") throw new ConflictError("Paid invoices cannot be voided.");
    inv.status = "void";
    const claimIdx = mem.foundingClaims.findIndex(
      (c) => c.organizationId === params.organizationId && c.heldInvoiceId === inv.id && c.status === "held",
    );
    if (claimIdx !== -1) {
      mem.foundingClaims.splice(claimIdx, 1);
      mem.foundingPool.heldCount = Math.max(0, mem.foundingPool.heldCount - 1);
    }
    return { notFound: false as const, invoice: inv, releasedHold: claimIdx !== -1 };
  },
  settleInvoiceAndRecordEventTx: async (params: {
    organizationId: string;
    invoiceId: string;
    gatewayProvider: BillingGateway;
    gatewayEventId: string;
    eventType: string;
    amountPaise: number;
    rawPayloadSanitized: Record<string, unknown>;
  }) => {
    if (mem.paymentEvents.some((e) => e.gatewayEventId === params.gatewayEventId)) {
      return { deduplicated: true as const };
    }
    const now = new Date();
    reconcileMemExpiredHolds(now);
    const inv = mem.invoices.find(
      (i) => i.id === params.invoiceId && i.organizationId === params.organizationId,
    );
    if (!inv) throw new Error("INVOICE_NOT_FOUND");
    if (inv.status === "paid" || inv.status === "void") {
      return { deduplicated: true as const };
    }

    inv.status = "paid";
    inv.paidAt = now;

    const sub = mem.subscriptions.find((s) => s.id === inv.subscriptionId)!;
    const org = mem.orgs.find((o) => o.id === inv.organizationId);
    const appliedPlanCode = derivePlanCodeFromInvoice(inv);

    if (appliedPlanCode === "founding_100") {
      if (sub.foundingDiscountCyclesRemaining > 0) {
        sub.foundingDiscountCyclesRemaining -= 1;
      } else if (org && !org.foundingOfferClaimed) {
        sub.foundingDiscountCyclesRemaining = FOUNDING_MAX_CYCLES - 1;
      } else {
        sub.foundingDiscountCyclesRemaining = 0;
      }
      const existingClaim = mem.foundingClaims.find((c) => c.organizationId === inv.organizationId);
      if (existingClaim?.status === "held") {
        existingClaim.status = "paid";
        existingClaim.heldInvoiceId = null;
        existingClaim.heldUntil = null;
        existingClaim.paidAt = now;
        mem.foundingPool.heldCount = Math.max(0, mem.foundingPool.heldCount - 1);
        mem.foundingPool.paidCount += 1;
      } else if (!existingClaim) {
        mem.foundingClaims.push({
          id: crypto.randomUUID(),
          organizationId: inv.organizationId,
          status: "paid",
          heldInvoiceId: null,
          heldUntil: null,
          claimedAt: now,
          paidAt: now,
        });
        mem.foundingPool.paidCount += 1;
      }
      if (org) org.foundingOfferClaimed = true;
    }

    sub.status = "active";
    sub.planCode = appliedPlanCode;
    sub.outletQuantity = inv.outletCount;
    sub.currentPeriodStart = inv.billingPeriodStart;
    sub.currentPeriodEnd = inv.billingPeriodEnd;
    sub.gatewayProvider = params.gatewayProvider;
    sub.updatedAt = now;

    mem.paymentEvents.push({
      id: crypto.randomUUID(),
      organizationId: params.organizationId,
      invoiceId: inv.id,
      gatewayProvider: params.gatewayProvider,
      gatewayEventId: params.gatewayEventId,
      eventType: params.eventType,
      amountPaise: params.amountPaise,
      status: "processed",
      rawPayloadSanitized: params.rawPayloadSanitized,
      createdAt: now,
    });

    return { deduplicated: false as const, invoice: inv, subscription: sub };
  },
  recordFailedPaymentAndMarkPastDueTx: async (params: {
    organizationId: string;
    invoiceId: string;
    subscriptionId: string;
    gatewayProvider: BillingGateway;
    gatewayEventId: string;
    eventType: string;
    amountPaise: number;
    rawPayloadSanitized: Record<string, unknown>;
  }) => {
    if (mem.paymentEvents.some((e) => e.gatewayEventId === params.gatewayEventId)) {
      return { deduplicated: true };
    }
    // Mirrors the repository: only the subscription's latest, still-unpaid invoice can lapse it.
    const inv = mem.invoices.find((i) => i.id === params.invoiceId);
    const latest = mem.invoices
      .filter((i) => i.subscriptionId === params.subscriptionId)
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime() ||
          b.invoiceNumber.localeCompare(a.invoiceNumber),
      )[0];
    const isCurrentUnpaidInvoice = inv?.status === "issued" && latest?.id === inv.id;
    mem.paymentEvents.push({
      id: crypto.randomUUID(),
      organizationId: params.organizationId,
      invoiceId: params.invoiceId,
      gatewayProvider: params.gatewayProvider,
      gatewayEventId: params.gatewayEventId,
      eventType: params.eventType,
      amountPaise: params.amountPaise,
      status: isCurrentUnpaidInvoice ? "failed" : "ignored",
      rawPayloadSanitized: params.rawPayloadSanitized,
      createdAt: new Date(),
    });
    if (!isCurrentUnpaidInvoice) {
      return { deduplicated: true };
    }
    const sub = mem.subscriptions.find((s) => s.id === params.subscriptionId);
    if (sub) {
      sub.status = "past_due";
      sub.updatedAt = new Date();
    }
    return { deduplicated: false };
  },
}));

import { GET as summaryGet } from "@/app/api/v1/billing/summary/route";
import { POST as checkoutPost } from "@/app/api/v1/billing/checkout/route";
import { POST as payInvoicePost } from "@/app/api/v1/billing/invoices/[invoiceId]/pay/route";
import { GET as receiptGet } from "@/app/api/v1/billing/invoices/[invoiceId]/receipt/route";
import { POST as webhookPost } from "@/app/api/v1/webhooks/cashfree/route";

const JWT_SECRET = "test-jwt-secret-key-at-least-32-chars-long";

async function sessionCookie(userId: string) {
  const jti = crypto.randomUUID();
  mem.sessions.push({
    id: crypto.randomUUID(),
    userId,
    tokenJti: jti,
    userAgent: "vitest",
    ipAddress: "127.0.0.1",
    expiresAt: new Date(Date.now() + 86400_000),
    revokedAt: null,
    createdAt: new Date(),
  });
  const jwt = await signSessionJwt({ sub: userId, jti, sysRole: "USER" });
  return `pp_session=${jwt}`;
}

function seedFixture() {
  const now = new Date();
  const orgId = crypto.randomUUID();
  const otherOrgId = crypto.randomUUID();
  const ownerId = crypto.randomUUID();
  const acctId = crypto.randomUUID();
  const supId = crypto.randomUUID();
  const otherOwnerId = crypto.randomUUID();
  const outletId = crypto.randomUUID();

  mem.users.push(
    {
      id: ownerId,
      name: "Arjun Owner",
      email: "arjun@example.com",
      mobile: "+919811011223",
      passwordHash: hashToken("pw"),
      systemRole: "USER",
      emailVerifiedAt: now,
      mobileVerifiedAt: now,
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: acctId,
      name: "Rakesh Accountant",
      email: null,
      mobile: "+919822044556",
      passwordHash: hashToken("pw"),
      systemRole: "USER",
      emailVerifiedAt: null,
      mobileVerifiedAt: now,
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: supId,
      name: "Anita Supervisor",
      email: null,
      mobile: "+919833055667",
      passwordHash: hashToken("pw"),
      systemRole: "USER",
      emailVerifiedAt: null,
      mobileVerifiedAt: now,
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: otherOwnerId,
      name: "Other Owner",
      email: "other@example.com",
      mobile: "+919844066778",
      passwordHash: hashToken("pw"),
      systemRole: "USER",
      emailVerifiedAt: now,
      mobileVerifiedAt: now,
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
  );

  mem.orgs.push(
    {
      id: orgId,
      ownerUserId: ownerId,
      name: "UP Fuels Pvt. Ltd.",
      status: "active",
      foundingOfferClaimed: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: otherOrgId,
      ownerUserId: otherOwnerId,
      name: "Other Org",
      status: "active",
      foundingOfferClaimed: false,
      createdAt: now,
      updatedAt: now,
    },
  );

  mem.entities.push({
    id: crypto.randomUUID(),
    organizationId: orgId,
    legalName: "UP Fuels Private Limited",
    entityType: "pvt_ltd",
    panEncrypted: "enc",
    panMasked: "AA***34F",
    panHash: "hash",
    gstin: "09AABCA1234F1Z5",
    createdAt: now,
    updatedAt: now,
  });

  mem.outlets.push({
    id: outletId,
    organizationId: orgId,
    name: "Lucknow Highway Outlet",
    address: "NH-27, Gomti Nagar Extension, Lucknow",
    city: "Lucknow",
    state: "Uttar Pradesh",
    pincode: "226010",
    latitude: 26.8467,
    longitude: 80.9462,
    hours: "Open · 24 hours",
    isOpen: true,
    saarthiVisibilityEnabled: true,
    verificationStatus: "verified",
    omcBrand: "IOCL",
    fuels: ["petrol", "diesel"],
    facilities: [],
    updatedAt: now,
  });

  mem.memberships.push(
    {
      id: crypto.randomUUID(),
      organizationId: orgId,
      userId: ownerId,
      outletId: null,
      role: "Owner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      organizationId: orgId,
      userId: acctId,
      outletId: null,
      role: "Accountant",
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      organizationId: orgId,
      userId: supId,
      outletId,
      role: "Supervisor",
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      organizationId: otherOrgId,
      userId: otherOwnerId,
      outletId: null,
      role: "Owner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
  );

  return { orgId, ownerId, acctId, supId, otherOwnerId, outletId };
}

describe("Phase 5 Billing, Subscriptions, Webhooks & Gate 2 Saarthi Integration", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test";
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.JWT_SECRET = JWT_SECRET;
    process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
    process.env.SUPPLIER_GST_STATE_CODE = "09";
    delete process.env.CASHFREE_CLIENT_ID;
    delete process.env.CASHFREE_CLIENT_SECRET;
    resetServerEnvCache();
  });

  beforeEach(() => {
    resetMem();
  });

  it("enforces billing RBAC, settles Founding 100 checkout in UP (CGST+SGST), generates GST receipt, and enforces cross-tenant isolation", async () => {
    const f = seedFixture();
    const ownerCookie = await sessionCookie(f.ownerId);
    const acctCookie = await sessionCookie(f.acctId);
    const supCookie = await sessionCookie(f.supId);
    const otherCookie = await sessionCookie(f.otherOwnerId);

    // Before checkout, Gate 2 fails (no active subscription yet)
    const beforeGate = await evaluateSaarthiEligibilityForOutlet({
      organization: mem.orgs[0]!,
      outlet: mem.outlets[0]!,
    });
    expect(beforeGate.eligible).toBe(false);
    expect(beforeGate.conditions.find((c) => c.key === "subscription_active")?.ok).toBe(false);

    // Supervisor blocked 403 on summary; Accountant & Owner allowed 200
    expect(
      (await summaryGet(new Request("http://localhost:3000/api/v1/billing/summary", { headers: { Cookie: supCookie } }))).status,
    ).toBe(403);

    const acctSummary = await summaryGet(
      new Request("http://localhost:3000/api/v1/billing/summary", {
        headers: { Cookie: acctCookie },
      }),
    );
    expect(acctSummary.status).toBe(200);
    const { data: acctBody } = await acctSummary.json();
    expect(acctBody.canManageBilling).toBe(false);
    expect(acctBody.foundingOfferEligible).toBe(true);

    // Accountant cannot call checkout (403)
    const acctCheckout = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: acctCookie },
        body: JSON.stringify({ outletCount: 1 }),
      }),
    );
    expect(acctCheckout.status).toBe(403);

    // Owner activates subscription via local MockBillingAdapter (Founding 100 + UP intra-state CGST+SGST)
    mem.redis.set("saarthi:outlets:public", "[]");
    const checkoutRes = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: ownerCookie },
        body: JSON.stringify({ outletCount: 1, claimFoundingOffer: true }),
      }),
    );
    expect(checkoutRes.status).toBe(201);
    const { data: checkoutBody } = await checkoutRes.json();
    expect(checkoutBody.mode).toBe("settled");
    expect(checkoutBody.subscription.status).toBe("active");
    expect(checkoutBody.subscription.foundingDiscountCyclesRemaining).toBe(11);
    expect(checkoutBody.invoice.cgstPaise).toBe(6745);
    expect(checkoutBody.invoice.sgstPaise).toBe(6746);
    expect(checkoutBody.invoice.igstPaise).toBe(0);
    expect(checkoutBody.invoice.totalPaise).toBe(88441);
    expect(checkoutBody.invoice.invoiceNumber).toMatch(/^VX-INV-\d{4}-0001$/);
    expect(mem.redis.has("saarthi:outlets:public")).toBe(false);
    expect(mem.syncCalls.length).toBeGreaterThanOrEqual(1);

    // Gate 2 now passes
    const afterGate = await evaluateSaarthiEligibilityForOutlet({
      organization: mem.orgs[0]!,
      outlet: mem.outlets[0]!,
    });
    expect(afterGate.eligible).toBe(true);

    // Accountant can download GST receipt HTML; cross-tenant receives 404
    const receiptRes = await receiptGet(
      new Request(`http://localhost:3000/api/v1/billing/invoices/${checkoutBody.invoice.id}/receipt`, {
        headers: { Cookie: acctCookie },
      }),
      { params: Promise.resolve({ invoiceId: checkoutBody.invoice.id }) },
    );
    expect(receiptRes.status).toBe(200);
    const html = await receiptRes.text();
    expect(html).toContain(checkoutBody.invoice.invoiceNumber);
    expect(html).toContain("CGST (9%)");
    expect(html).toContain("UP Fuels Private Limited");

    const crossReceipt = await receiptGet(
      new Request(`http://localhost:3000/api/v1/billing/invoices/${checkoutBody.invoice.id}/receipt`, {
        headers: { Cookie: otherCookie },
      }),
      { params: Promise.resolve({ invoiceId: checkoutBody.invoice.id }) },
    );
    expect(crossReceipt.status).toBe(404);
  });

  it("refuses a checkout for fewer outlets than the organization has, but allows paying ahead", async () => {
    const f = seedFixture();
    const ownerCookie = await sessionCookie(f.ownerId);
    const firstOutlet = mem.outlets[0]!;
    mem.outlets.push(
      { ...firstOutlet, id: crypto.randomUUID(), name: "Kanpur City Outlet" },
      { ...firstOutlet, id: crypto.randomUUID(), name: "Agra Bypass Outlet" },
    );
    const checkout = (body: Record<string, unknown>) =>
      checkoutPost(
        new Request("http://localhost:3000/api/v1/billing/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: ownerCookie },
          body: JSON.stringify(body),
        }),
      );

    // Paying for 1 of 3 outlets is refused before any invoice or founding claim is written
    const underpaid = await checkout({ outletCount: 1, claimFoundingOffer: true });
    expect(underpaid.status).toBe(400);
    const { error } = await underpaid.json();
    expect(error.fieldErrors.outletCount).toBe("Must be at least 3.");
    expect(mem.invoices).toHaveLength(0);
    expect(mem.subscriptions).toHaveLength(0);
    expect(mem.orgs[0]!.foundingOfferClaimed).toBe(false);

    // Without a count, every outlet is billed
    const defaulted = await checkout({ claimFoundingOffer: false });
    expect(defaulted.status).toBe(201);
    expect((await defaulted.json()).data.invoice.outletCount).toBe(3);

    // Paying ahead for more outlets than exist is allowed
    const ahead = await checkout({ outletCount: 5, claimFoundingOffer: false });
    expect(ahead.status).toBe(201);
    const { data: aheadBody } = await ahead.json();
    expect(aheadBody.invoice.outletCount).toBe(5);
    expect(aheadBody.subscription.outletQuantity).toBe(5);
  });

  it("verifies webhook HMAC signature, deduplicates replay events, and toggles Gate 2 on failure", async () => {
    const f = seedFixture();
    const ownerCookie = await sessionCookie(f.ownerId);

    // Inject a pending external gateway adapter to test async webhook settlement & replay
    const pendingAdapter: PaymentGatewayAdapter = {
      provider: "cashfree",
      async createInvoicePayment(params) {
        return {
          mode: "pending",
          gatewayOrderId: params.invoiceNumber,
          gatewaySubscriptionId: null,
          paymentSessionId: "sess_123",
        };
      },
      verifyWebhookSignature({ rawBody, headers }) {
        const ts = headers.get("x-webhook-timestamp") ?? "";
        const sig = headers.get("x-webhook-signature") ?? "";
        return (
          sig.length > 0 &&
          sig === signWebhookPayload({ timestamp: ts, rawBody, secret: JWT_SECRET })
        );
      },
    };
    setPaymentGatewayAdapter(pendingAdapter);

    const checkoutRes = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: ownerCookie },
        body: JSON.stringify({ outletCount: 1 }),
      }),
    );
    expect(checkoutRes.status).toBe(201);
    const { data: pendingBody } = await checkoutRes.json();
    expect(pendingBody.mode).toBe("pending");
    expect(pendingBody.subscription.status).toBe("incomplete");
    expect(pendingBody.subscription.foundingDiscountCyclesRemaining).toBe(12);

    // Repeating identical checkout while open issued invoice exists returns the same invoice (no duplicate VX-INV-...)
    const repeatCheckoutRes = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: ownerCookie },
        body: JSON.stringify({ outletCount: 1 }),
      }),
    );
    expect(repeatCheckoutRes.status).toBe(200);
    const { data: repeatBody } = await repeatCheckoutRes.json();
    expect(repeatBody.reused).toBe(true);
    expect(repeatBody.invoice.id).toBe(pendingBody.invoice.id);
    expect(repeatBody.invoice.invoiceNumber).toBe(pendingBody.invoice.invoiceNumber);
    expect(mem.invoices).toHaveLength(1);

    const successPayload = JSON.stringify({
      event_id: "evt_cf_unique_001",
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: {
        order: { order_id: pendingBody.invoice.invoiceNumber, order_amount: 884.41 },
        payment: { cf_payment_id: "pay_991", payment_status: "SUCCESS" },
      },
    });

    // Tampered webhook signature rejected 401
    const badWebhook = await webhookPost(
      new Request("http://localhost:3000/api/v1/webhooks/cashfree", {
        method: "POST",
        headers: { "x-webhook-timestamp": "1733500000", "x-webhook-signature": "bad" },
        body: successPayload,
      }),
    );
    expect(badWebhook.status).toBe(401);

    const ts = "1733500000";
    const validSig = signWebhookPayload({ timestamp: ts, rawBody: successPayload, secret: JWT_SECRET });

    // Valid webhook settles invoice & activates subscription (cycles 12 -> 11)
    const okWebhook = await webhookPost(
      new Request("http://localhost:3000/api/v1/webhooks/cashfree", {
        method: "POST",
        headers: { "x-webhook-timestamp": ts, "x-webhook-signature": validSig },
        body: successPayload,
      }),
    );
    expect(okWebhook.status).toBe(200);
    expect(mem.subscriptions[0]!.status).toBe("active");
    expect(mem.subscriptions[0]!.foundingDiscountCyclesRemaining).toBe(11);

    // Replay same event_id: returns 200 deduplicated without decrementing cycles again!
    const replayWebhook = await webhookPost(
      new Request("http://localhost:3000/api/v1/webhooks/cashfree", {
        method: "POST",
        headers: { "x-webhook-timestamp": ts, "x-webhook-signature": validSig },
        body: successPayload,
      }),
    );
    expect(replayWebhook.status).toBe(200);
    const { data: replayBody } = await replayWebhook.json();
    expect(replayBody.deduplicated).toBe(true);
    expect(mem.subscriptions[0]!.foundingDiscountCyclesRemaining).toBe(11);

    // Already paid invoice returns 409 on manual /pay
    const doublePay = await payInvoicePost(
      new Request(`http://localhost:3000/api/v1/billing/invoices/${pendingBody.invoice.id}/pay`, {
        method: "POST",
        headers: { Cookie: ownerCookie },
      }),
      { params: Promise.resolve({ invoiceId: pendingBody.invoice.id }) },
    );
    expect(doublePay.status).toBe(409);

    // Failed renewal webhook transitions subscription to past_due and fails Gate 2
    const renewalRes = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: ownerCookie },
        body: JSON.stringify({ outletCount: 1 }),
      }),
    );
    expect(renewalRes.status).toBe(201);
    const { data: renewalBody } = await renewalRes.json();
    expect(renewalBody.invoice.invoiceNumber).not.toBe(pendingBody.invoice.invoiceNumber);

    mem.redis.set("saarthi:outlets:public", "cached");
    const failPayload = JSON.stringify({
      event_id: "evt_cf_fail_002",
      type: "PAYMENT_FAILED_WEBHOOK",
      data: {
        order: { order_id: renewalBody.invoice.invoiceNumber },
        payment: { cf_payment_id: "pay_992", payment_status: "FAILED" },
      },
    });
    const failSig = signWebhookPayload({ timestamp: ts, rawBody: failPayload, secret: JWT_SECRET });
    const failWebhook = await webhookPost(
      new Request("http://localhost:3000/api/v1/webhooks/cashfree", {
        method: "POST",
        headers: { "x-webhook-timestamp": ts, "x-webhook-signature": failSig },
        body: failPayload,
      }),
    );
    expect(failWebhook.status).toBe(200);
    expect(mem.subscriptions[0]!.status).toBe("past_due");
    expect(mem.redis.has("saarthi:outlets:public")).toBe(false);

    const lapsedGate = await evaluateSaarthiEligibilityForOutlet({
      organization: mem.orgs[0]!,
      outlet: mem.outlets[0]!,
    });
    expect(lapsedGate.eligible).toBe(false);
    expect(lapsedGate.conditions.find((c) => c.key === "subscription_active")?.ok).toBe(false);
  });

  it("expires active subscriptions strictly at currentPeriodEnd and applies plan/period/quantity only on settlement", async () => {
    const f = seedFixture();
    const ownerCookie = await sessionCookie(f.ownerId);

    const pendingAdapter: PaymentGatewayAdapter = {
      provider: "cashfree",
      async createInvoicePayment(params) {
        return {
          mode: "pending",
          gatewayOrderId: params.invoiceNumber,
          gatewaySubscriptionId: null,
          paymentSessionId: "sess_upgrade",
        };
      },
      verifyWebhookSignature({ rawBody, headers }) {
        const ts = headers.get("x-webhook-timestamp") ?? "";
        const sig = headers.get("x-webhook-signature") ?? "";
        return (
          sig.length > 0 &&
          sig === signWebhookPayload({ timestamp: ts, rawBody, secret: JWT_SECRET })
        );
      },
    };

    // 1. Seed an active subscription that has already passed currentPeriodEnd (no grace period)
    const pastStart = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);
    const pastEnd = new Date(Date.now() - 1000);
    mem.subscriptions.push({
      id: crypto.randomUUID(),
      organizationId: f.orgId,
      planCode: "founding_100",
      status: "active",
      outletQuantity: 1,
      unitPricePaise: 149900,
      foundingDiscountCyclesRemaining: 11,
      currentPeriodStart: pastStart,
      currentPeriodEnd: pastEnd,
      gatewayProvider: "mock",
      gatewaySubscriptionId: null,
      createdAt: pastStart,
      updatedAt: pastStart,
    });
    mem.redis.set("saarthi:outlets:public", "stale_cached");

    const expiredGate = await evaluateSaarthiEligibilityForOutlet({
      organization: mem.orgs[0]!,
      outlet: mem.outlets[0]!,
    });
    expect(expiredGate.eligible).toBe(false);
    expect(expiredGate.conditions.find((c) => c.key === "subscription_active")).toMatchObject({
      ok: false,
      detail: "Subscription expired — renew in Billing",
    });
    expect(mem.subscriptions[0]!.status).toBe("expired");
    expect(mem.redis.has("saarthi:outlets:public")).toBe(false);

    // Summary also reflects expired status cleanly
    const summaryExpired = await summaryGet(
      new Request("http://localhost:3000/api/v1/billing/summary", {
        headers: { Cookie: ownerCookie },
      }),
    );
    expect((await summaryExpired.json()).data.subscription.status).toBe("expired");

    // 2. Reactivate with a known future period (1 outlet, founding_100, cyclesRemaining = 10)
    const activeStart = new Date();
    const activeEnd = new Date(activeStart.getTime() + 10 * 24 * 60 * 60 * 1000);
    Object.assign(mem.subscriptions[0]!, {
      status: "active",
      planCode: "founding_100",
      outletQuantity: 1,
      foundingDiscountCyclesRemaining: 10,
      currentPeriodStart: activeStart,
      currentPeriodEnd: activeEnd,
    });

    // Issue an unpaid checkout upgrading outlets (1 -> 3) and switching to standard plan
    setPaymentGatewayAdapter(pendingAdapter);
    const upgradeCheckout = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: ownerCookie },
        body: JSON.stringify({ outletCount: 3, claimFoundingOffer: false }),
      }),
    );
    expect(upgradeCheckout.status).toBe(201);
    const { data: upgradeBody } = await upgradeCheckout.json();
    expect(upgradeBody.mode).toBe("pending");

    // Subscription MUST remain untouched until invoice is paid
    expect(mem.subscriptions[0]!.status).toBe("active");
    expect(mem.subscriptions[0]!.planCode).toBe("founding_100");
    expect(mem.subscriptions[0]!.outletQuantity).toBe(1);
    expect(mem.subscriptions[0]!.currentPeriodStart.getTime()).toBe(activeStart.getTime());
    expect(mem.subscriptions[0]!.currentPeriodEnd.getTime()).toBe(activeEnd.getTime());
    expect(mem.subscriptions[0]!.foundingDiscountCyclesRemaining).toBe(10);

    // Invoice carries requested values
    expect(upgradeBody.invoice.outletCount).toBe(3);
    expect(upgradeBody.invoice.discountPaise).toBe(0);

    // 3. Settle invoice via webhook: period, planCode, and outletQuantity update atomically
    const payload = JSON.stringify({
      event_id: "evt_upgrade_settled_001",
      type: "PAYMENT_SUCCESS_WEBHOOK",
      data: {
        order: { order_id: upgradeBody.invoice.invoiceNumber },
        payment: { cf_payment_id: "pay_upg_001", payment_status: "SUCCESS" },
      },
    });
    const ts = "1733500100";
    const sig = signWebhookPayload({ timestamp: ts, rawBody: payload, secret: JWT_SECRET });

    const settleRes = await webhookPost(
      new Request("http://localhost:3000/api/v1/webhooks/cashfree", {
        method: "POST",
        headers: { "x-webhook-timestamp": ts, "x-webhook-signature": sig },
        body: payload,
      }),
    );
    expect(settleRes.status).toBe(200);

    expect(mem.subscriptions[0]!.status).toBe("active");
    expect(mem.subscriptions[0]!.planCode).toBe("standard");
    expect(mem.subscriptions[0]!.outletQuantity).toBe(3);
    expect(mem.subscriptions[0]!.currentPeriodEnd.getTime()).toBe(
      new Date(upgradeBody.invoice.billingPeriodEnd).getTime(),
    );
    // Switching to standard (discountPaise = 0) preserves remaining founding cycles
    expect(mem.subscriptions[0]!.foundingDiscountCyclesRemaining).toBe(10);
  });
});
