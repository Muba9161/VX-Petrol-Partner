import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { InvoiceLineItem } from "@/db/schema/billing";
import type {
  BillingGateway,
  BillingPlanCode,
  InvoiceStatus,
  MembershipRole,
  MembershipStatus,
  SubscriptionStatus,
} from "@/db/schema/enums";
import { signSessionJwt } from "@/server/auth/jwt";
import {
  setPaymentGatewayAdapter,
  type PaymentGatewayAdapter,
} from "@/server/billing/gateway.adapter";
import {
  calculateInvoiceBreakdown,
  derivePlanCodeFromInvoice,
  FOUNDING_COUPON_CODE,
  FOUNDING_DISCOUNT_PAISE,
  FOUNDING_MAX_CYCLES,
  FOUNDING_MAX_PLACES,
  STANDARD_OUTLET_PAISE,
} from "@/server/billing/pricing";
import { resetServerEnvCache } from "@/server/config/env";
import { ConflictError } from "@/server/lib/http";

const state = {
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
  outlets: [] as {
    id: string;
    organizationId: string;
    state: string;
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
  claims: [] as {
    id: string;
    organizationId: string;
    status: "held" | "paid";
    heldInvoiceId: string | null;
    heldUntil: Date | null;
    claimedAt: Date;
    paidAt: Date | null;
  }[],
  pool: { maxPlaces: FOUNDING_MAX_PLACES, heldCount: 0, paidCount: 0 },
  paymentEvents: [] as { gatewayEventId: string }[],
  poolMutex: Promise.resolve(),
};

function withPoolLock<T>(work: () => Promise<T>): Promise<T> {
  const next = state.poolMutex.then(work, work);
  state.poolMutex = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function reconcileExpiredHoldsSync(now = new Date()) {
  for (const inv of state.invoices) {
    if (inv.status === "issued" && inv.dueAt && inv.dueAt.getTime() <= now.getTime()) {
      inv.status = "void";
    }
  }
  for (let i = state.claims.length - 1; i >= 0; i -= 1) {
    const c = state.claims[i]!;
    if (c.status !== "held") continue;
    const inv = c.heldInvoiceId
      ? state.invoices.find((row) => row.id === c.heldInvoiceId)
      : null;
    const isExpired =
      (c.heldUntil && c.heldUntil.getTime() <= now.getTime()) || inv?.status === "void";
    if (isExpired) {
      state.claims.splice(i, 1);
      state.pool.heldCount = Math.max(0, state.pool.heldCount - 1);
    }
  }
}

function resetState() {
  state.users.length = 0;
  state.orgs.length = 0;
  state.outlets.length = 0;
  state.memberships.length = 0;
  state.sessions.length = 0;
  state.subscriptions.length = 0;
  state.invoices.length = 0;
  state.claims.length = 0;
  state.pool = { maxPlaces: FOUNDING_MAX_PLACES, heldCount: 0, paidCount: 0 };
  state.paymentEvents.length = 0;
  state.poolMutex = Promise.resolve();
  setPaymentGatewayAdapter(null);
}

vi.mock("@/server/redis/client", () => ({
  getRedis: () => ({
    async get() {
      return null;
    },
    async set() {
      return "OK";
    },
    async del() {
      return 0;
    },
  }),
}));

vi.mock("@/server/auth/auth.repository", () => ({
  findSessionByJti: async (jti: string) =>
    state.sessions.find((s) => s.tokenJti === jti) ?? null,
  findUserById: async (userId: string) =>
    state.users.find((u) => u.id === userId) ?? null,
  loadUserTenantContext: async (userId: string) => {
    const memberships = state.memberships.filter((m) => m.userId === userId);
    const orgId = memberships[0]?.organizationId;
    const organization = state.orgs.find((o) => o.id === orgId) ?? null;
    return { memberships, organization };
  },
}));

vi.mock("@/server/audit/audit.service", () => ({
  recordAudit: async () => undefined,
}));

vi.mock("@/server/availability/saarthi.cache", () => ({
  invalidateSaarthiCache: async () => undefined,
}));

vi.mock("@/server/availability/saarthi.service", () => ({
  recordSaarthiSyncForOutlet: async () => ({ eligible: false, payloadSnapshot: null }),
}));

vi.mock("@/server/billing/billing.repository", () => ({
  findSubscriptionByOrgId: async (orgId: string) =>
    state.subscriptions.find((s) => s.organizationId === orgId) ?? null,
  markSubscriptionExpiredIfElapsed: async (subId: string, now = new Date()) => {
    const sub = state.subscriptions.find(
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
  reconcileExpiredHoldsAndGetPool: async (orgId: string, now = new Date()) =>
    withPoolLock(async () => {
      reconcileExpiredHoldsSync(now);
      const claim = state.claims.find((c) => c.organizationId === orgId);
      return {
        pool: {
          ...state.pool,
          placesRemaining: Math.max(
            0,
            state.pool.maxPlaces - state.pool.heldCount - state.pool.paidCount,
          ),
        },
        orgClaimStatus: claim?.status ?? null,
      };
    }),
  listInvoicesByOrgId: async (orgId: string, limit = 25) =>
    state.invoices
      .filter((i) => i.organizationId === orgId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit),
  findInvoiceByIdInOrg: async (orgId: string, invoiceId: string) =>
    state.invoices.find((i) => i.id === invoiceId && i.organizationId === orgId) ?? null,
  findInvoiceByNumber: async (invoiceNumber: string) =>
    state.invoices.find((i) => i.invoiceNumber === invoiceNumber) ?? null,
  countOutletsInOrg: async (orgId: string) =>
    state.outlets.filter((o) => o.organizationId === orgId).length,
  listOutletIdsInOrg: async (orgId: string) =>
    state.outlets.filter((o) => o.organizationId === orgId).map((o) => o.id),
  findOrgBillingProfile: async (orgId: string) => ({
    organization: state.orgs.find((o) => o.id === orgId) ?? null,
    primaryEntity: null,
    primaryOutletState: state.outlets.find((o) => o.organizationId === orgId)?.state ?? null,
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
  }) =>
    withPoolLock(async () => {
      reconcileExpiredHoldsSync(params.periodStart);
      const org = state.orgs.find((o) => o.id === params.organizationId);
      let sub = state.subscriptions.find((s) => s.organizationId === params.organizationId);
      const claim = state.claims.find((c) => c.organizationId === params.organizationId);

      // Yield across a timer tick while holding the pool lock to ensure concurrent checkouts serialize cleanly.
      await new Promise((resolve) => setTimeout(resolve, 10));

      const alreadyPaid = Boolean(org?.foundingOfferClaimed || claim?.status === "paid");
      let applyFoundingDiscount = false;
      let reserveNewHold = false;
      let keepExistingHold = false;

      if (alreadyPaid) {
        applyFoundingDiscount =
          (sub?.foundingDiscountCyclesRemaining ?? 0) > 0 && params.requestFoundingOffer;
      } else if (claim?.status === "held") {
        applyFoundingDiscount = params.requestFoundingOffer;
        keepExistingHold = params.requestFoundingOffer;
      } else if (
        params.requestFoundingOffer &&
        state.pool.heldCount + state.pool.paidCount < state.pool.maxPlaces
      ) {
        applyFoundingDiscount = true;
        reserveNewHold = true;
      }

      const targetPlanCode: BillingPlanCode = applyFoundingDiscount ? "founding_100" : "standard";
      if (sub) {
        const reusable = state.invoices.find(
          (inv) =>
            inv.organizationId === params.organizationId &&
            inv.status === "issued" &&
            inv.outletCount === params.outletQuantity &&
            derivePlanCodeFromInvoice(inv) === targetPlanCode &&
            inv.billingPeriodEnd.getTime() > params.periodStart.getTime() &&
            (!inv.dueAt || inv.dueAt.getTime() > params.periodStart.getTime()),
        );
        if (reusable) {
          return { reused: true, subscription: sub, invoice: reusable };
        }
      }

      const pricing = calculateInvoiceBreakdown({
        outletCount: params.outletQuantity,
        applyFoundingDiscount,
        buyerStateCode: params.buyerStateCode,
        supplierStateCode: params.supplierStateCode,
      });

      const year = params.periodStart.getUTCFullYear();
      const prefix = `VX-INV-${year}-`;
      const seq = state.invoices.filter((i) => i.invoiceNumber.startsWith(prefix)).length + 1;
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
          createdAt: params.periodStart,
          updatedAt: params.periodStart,
        };
        state.subscriptions.push(sub);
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
        createdAt: params.periodStart,
      };
      state.invoices.push(invoice);

      if (reserveNewHold) {
        if (state.pool.heldCount + state.pool.paidCount >= state.pool.maxPlaces) {
          throw new Error("CHECK_CONSTRAINT_VIOLATION: founding_offer_pool_cap_ck");
        }
        state.claims.push({
          id: crypto.randomUUID(),
          organizationId: params.organizationId,
          status: "held",
          heldInvoiceId: invoice.id,
          heldUntil: params.dueAt,
          claimedAt: params.periodStart,
          paidAt: null,
        });
        state.pool.heldCount += 1;
      } else if (keepExistingHold && claim) {
        claim.heldInvoiceId = invoice.id;
        claim.heldUntil = params.dueAt;
      }

      return { reused: false, subscription: sub, invoice };
    }),
  voidInvoiceAndReleaseHoldTx: async (params: {
    organizationId: string;
    invoiceId: string;
    now?: Date;
  }) =>
    withPoolLock(async () => {
      const now = params.now ?? new Date();
      reconcileExpiredHoldsSync(now);
      const inv = state.invoices.find(
        (i) => i.id === params.invoiceId && i.organizationId === params.organizationId,
      );
      if (!inv) return { notFound: true as const };
      if (inv.status === "paid") throw new ConflictError("Paid invoices cannot be voided.");
      inv.status = "void";
      const idx = state.claims.findIndex(
        (c) =>
          c.organizationId === params.organizationId &&
          c.heldInvoiceId === inv.id &&
          c.status === "held",
      );
      if (idx !== -1) {
        state.claims.splice(idx, 1);
        state.pool.heldCount = Math.max(0, state.pool.heldCount - 1);
      }
      return { notFound: false as const, invoice: inv, releasedHold: idx !== -1 };
    }),
  settleInvoiceAndRecordEventTx: async (params: {
    organizationId: string;
    invoiceId: string;
    gatewayProvider: BillingGateway;
    gatewayEventId: string;
    eventType: string;
    amountPaise: number;
    rawPayloadSanitized: Record<string, unknown>;
  }) =>
    withPoolLock(async () => {
      if (state.paymentEvents.some((e) => e.gatewayEventId === params.gatewayEventId)) {
        return { deduplicated: true as const };
      }
      const now = new Date();
      reconcileExpiredHoldsSync(now);
      const inv = state.invoices.find(
        (i) => i.id === params.invoiceId && i.organizationId === params.organizationId,
      );
      if (!inv) throw new Error("INVOICE_NOT_FOUND");
      if (inv.status === "paid" || inv.status === "void") {
        return { deduplicated: true as const };
      }

      inv.status = "paid";
      inv.paidAt = now;
      const sub = state.subscriptions.find((s) => s.id === inv.subscriptionId)!;
      const org = state.orgs.find((o) => o.id === inv.organizationId);
      const appliedPlanCode = derivePlanCodeFromInvoice(inv);

      if (appliedPlanCode === "founding_100") {
        if (sub.foundingDiscountCyclesRemaining > 0) {
          sub.foundingDiscountCyclesRemaining -= 1;
        } else if (org && !org.foundingOfferClaimed) {
          sub.foundingDiscountCyclesRemaining = FOUNDING_MAX_CYCLES - 1;
        } else {
          sub.foundingDiscountCyclesRemaining = 0;
        }
        const claim = state.claims.find((c) => c.organizationId === inv.organizationId);
        if (claim?.status === "held") {
          claim.status = "paid";
          claim.heldInvoiceId = null;
          claim.heldUntil = null;
          claim.paidAt = now;
          state.pool.heldCount = Math.max(0, state.pool.heldCount - 1);
          state.pool.paidCount += 1;
        } else if (!claim) {
          state.claims.push({
            id: crypto.randomUUID(),
            organizationId: inv.organizationId,
            status: "paid",
            heldInvoiceId: null,
            heldUntil: null,
            claimedAt: now,
            paidAt: now,
          });
          state.pool.paidCount += 1;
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

      state.paymentEvents.push({ gatewayEventId: params.gatewayEventId });
      return { deduplicated: false as const, invoice: inv, subscription: sub };
    }),
}));

import { POST as checkoutPost } from "@/app/api/v1/billing/checkout/route";
import { POST as payPost } from "@/app/api/v1/billing/invoices/[invoiceId]/pay/route";
import { GET as receiptGet } from "@/app/api/v1/billing/invoices/[invoiceId]/receipt/route";
import { POST as voidPost } from "@/app/api/v1/billing/invoices/[invoiceId]/void/route";
import { GET as summaryGet } from "@/app/api/v1/billing/summary/route";

async function createOwnerTenant(label: string) {
  const userId = crypto.randomUUID();
  const orgId = crypto.randomUUID();
  const now = new Date();
  state.users.push({
    id: userId,
    name: `Owner ${label}`,
    email: `owner-${label.toLowerCase()}@petrol.in`,
    mobile: `+9198${String(Math.floor(10000000 + Math.random() * 89999999))}`,
    passwordHash: "hash",
    systemRole: "USER",
    emailVerifiedAt: now,
    mobileVerifiedAt: now,
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  state.orgs.push({
    id: orgId,
    ownerUserId: userId,
    name: `Station ${label}`,
    status: "active",
    foundingOfferClaimed: false,
    createdAt: now,
    updatedAt: now,
  });
  state.outlets.push({
    id: crypto.randomUUID(),
    organizationId: orgId,
    state: "Uttar Pradesh",
  });
  state.memberships.push({
    id: crypto.randomUUID(),
    organizationId: orgId,
    userId,
    outletId: null,
    role: "Owner",
    status: "active",
    createdAt: now,
    updatedAt: now,
  });

  const jti = crypto.randomUUID();
  state.sessions.push({
    id: crypto.randomUUID(),
    userId,
    tokenJti: jti,
    userAgent: "vitest",
    ipAddress: "127.0.0.1",
    expiresAt: new Date(Date.now() + 3600_000),
    revokedAt: null,
    createdAt: now,
  });
  const jwt = await signSessionJwt({ sub: userId, jti, sysRole: "USER" });
  return { userId, orgId, cookie: `pp_session=${jwt}` };
}

function seedPaidFoundingOrgs(count: number) {
  const now = new Date();
  for (let i = 0; i < count; i += 1) {
    const userId = crypto.randomUUID();
    const orgId = crypto.randomUUID();
    state.users.push({
      id: userId,
      name: `Paid Owner ${i + 1}`,
      email: `paid-${i + 1}@petrol.in`,
      mobile: `+9197${String(10000000 + i)}`,
      passwordHash: "hash",
      systemRole: "USER",
      emailVerifiedAt: now,
      mobileVerifiedAt: now,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    state.orgs.push({
      id: orgId,
      ownerUserId: userId,
      name: `Paid Fuels ${i + 1}`,
      status: "active",
      foundingOfferClaimed: true,
      createdAt: now,
      updatedAt: now,
    });
    state.claims.push({
      id: crypto.randomUUID(),
      organizationId: orgId,
      status: "paid",
      heldInvoiceId: null,
      heldUntil: null,
      claimedAt: now,
      paidAt: now,
    });
  }
  state.pool.paidCount = count;
  state.pool.heldCount = 0;
}

const pendingAdapter: PaymentGatewayAdapter = {
  provider: "mock",
  async createInvoicePayment(input) {
    return {
      mode: "pending",
      gatewayOrderId: input.invoiceNumber,
      paymentSessionId: `sess_${input.invoiceNumber}`,
      gatewaySubscriptionId: null,
    };
  },
  verifyWebhookSignature() {
    return true;
  },
};

describe("Founding 100 atomic 100-place cap & FOUNDING100 auto-coupon", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
    process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
    process.env.SUPPLIER_GST_STATE_CODE = "09";
    resetServerEnvCache();
  });

  beforeEach(() => {
    resetState();
  });

  it("100th owner receives auto-applied FOUNDING100 coupon and 101st receives standard price with no coupon", async () => {
    seedPaidFoundingOrgs(99);
    const owner100 = await createOwnerTenant("100");
    const owner101 = await createOwnerTenant("101");

    // 100th owner summary shows FOUNDING100 coupon and 1 remaining place
    const sum100 = await (
      await summaryGet(
        new Request("http://localhost:3000/api/v1/billing/summary", {
          headers: { Cookie: owner100.cookie },
        }),
      )
    ).json();
    expect(sum100.data.foundingOfferEligible).toBe(true);
    expect(sum100.data.autoCouponCode).toBe("FOUNDING100");
    expect(sum100.data.foundingPlacesRemaining).toBe(1);
    expect(sum100.data.currentEstimate.discountPaise).toBe(FOUNDING_DISCOUNT_PAISE);

    // 100th owner checks out (empty body — owner types nothing) -> gets FOUNDING100
    const res100 = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { Cookie: owner100.cookie },
      }),
    );
    expect(res100.status).toBe(201);
    const body100 = (await res100.json()).data;
    expect(body100.invoice.couponCode).toBe("FOUNDING100");
    expect(body100.invoice.discountPaise).toBe(74950);
    expect(body100.invoice.totalPaise).toBe(88441);

    const receipt100Html = await (
      await receiptGet(
        new Request(`http://localhost:3000/api/v1/billing/invoices/${body100.invoice.id}/receipt`, {
          headers: { Cookie: owner100.cookie },
        }),
        { params: Promise.resolve({ invoiceId: body100.invoice.id }) },
      )
    ).text();
    expect(receipt100Html).toContain("FOUNDING100");
    expect(receipt100Html).toContain("₹749.50");

    // 101st owner summary now sees 0 places left and no coupon
    const sum101 = await (
      await summaryGet(
        new Request("http://localhost:3000/api/v1/billing/summary", {
          headers: { Cookie: owner101.cookie },
        }),
      )
    ).json();
    expect(sum101.data.foundingOfferEligible).toBe(false);
    expect(sum101.data.autoCouponCode).toBeNull();
    expect(sum101.data.foundingPlacesRemaining).toBe(0);
    expect(sum101.data.currentEstimate.discountPaise).toBe(0);
    expect(sum101.data.currentEstimate.subtotalPaise).toBe(STANDARD_OUTLET_PAISE);

    // 101st owner checks out -> standard rate, no coupon applied
    const res101 = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { Cookie: owner101.cookie },
      }),
    );
    expect(res101.status).toBe(201);
    const body101 = (await res101.json()).data;
    expect(body101.invoice.couponCode).toBeNull();
    expect(body101.invoice.discountPaise).toBe(0);
    expect(body101.invoice.taxablePaise).toBe(STANDARD_OUTLET_PAISE);
    expect(body101.subscription.planCode).toBe("standard");

    const receipt101Html = await (
      await receiptGet(
        new Request(`http://localhost:3000/api/v1/billing/invoices/${body101.invoice.id}/receipt`, {
          headers: { Cookie: owner101.cookie },
        }),
        { params: Promise.resolve({ invoiceId: body101.invoice.id }) },
      )
    ).text();
    expect(receipt101Html).not.toContain("FOUNDING100");
  });

  it("serializes concurrent checkouts for place #100 so exactly one wins FOUNDING100 and one gets standard price", async () => {
    seedPaidFoundingOrgs(99);
    const contenderA = await createOwnerTenant("A");
    const contenderB = await createOwnerTenant("B");

    const [resA, resB] = await Promise.all([
      checkoutPost(
        new Request("http://localhost:3000/api/v1/billing/checkout", {
          method: "POST",
          headers: { Cookie: contenderA.cookie },
        }),
      ),
      checkoutPost(
        new Request("http://localhost:3000/api/v1/billing/checkout", {
          method: "POST",
          headers: { Cookie: contenderB.cookie },
        }),
      ),
    ]);

    expect(resA.status).toBe(201);
    expect(resB.status).toBe(201);
    const invA = (await resA.json()).data.invoice;
    const invB = (await resB.json()).data.invoice;

    const results = [invA, invB];
    const winners = results.filter((inv) => inv.couponCode === "FOUNDING100");
    const fallbacks = results.filter((inv) => inv.couponCode === null);

    expect(winners).toHaveLength(1);
    expect(winners[0]!.discountPaise).toBe(74950);
    expect(fallbacks).toHaveLength(1);
    expect(fallbacks[0]!.discountPaise).toBe(0);
    expect(fallbacks[0]!.taxablePaise).toBe(STANDARD_OUTLET_PAISE);
    expect(state.pool.paidCount + state.pool.heldCount).toBe(100);
  });

  it("releases a held place when an unpaid founding invoice is voided or expires past dueAt", async () => {
    seedPaidFoundingOrgs(99);
    setPaymentGatewayAdapter(pendingAdapter);

    const owner100 = await createOwnerTenant("Holder");
    const owner101 = await createOwnerTenant("Waitlist1");
    const owner102 = await createOwnerTenant("Waitlist2");

    // Owner 100 holds slot #100 with unpaid pending invoice
    const holdRes = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { Cookie: owner100.cookie },
      }),
    );
    expect(holdRes.status).toBe(201);
    const holdInv = (await holdRes.json()).data.invoice;
    expect(holdInv.couponCode).toBe("FOUNDING100");
    expect(state.pool.heldCount).toBe(1);
    expect(state.pool.paidCount).toBe(99);

    // Owner 100 voids their unpaid invoice -> held slot returns to pool
    const voidRes = await voidPost(
      new Request(`http://localhost:3000/api/v1/billing/invoices/${holdInv.id}/void`, {
        method: "POST",
        headers: { Cookie: owner100.cookie },
      }),
      { params: Promise.resolve({ invoiceId: holdInv.id }) },
    );
    expect(voidRes.status).toBe(200);
    const voidData = (await voidRes.json()).data;
    expect(voidData.releasedHold).toBe(true);
    expect(voidData.invoice.status).toBe("void");
    expect(state.pool.heldCount).toBe(0);

    // Owner 101 now holds slot #100 cleanly
    const res101 = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { Cookie: owner101.cookie },
      }),
    );
    const inv101 = (await res101.json()).data.invoice;
    expect(inv101.couponCode).toBe("FOUNDING100");
    expect(state.pool.heldCount).toBe(1);

    // Simulate Owner 101's unpaid invoice expiring past its dueAt timestamp
    const inv101Row = state.invoices.find((i) => i.id === inv101.id)!;
    inv101Row.dueAt = new Date(Date.now() - 1000);
    const claim101Row = state.claims.find((c) => c.organizationId === owner101.orgId)!;
    claim101Row.heldUntil = new Date(Date.now() - 1000);

    // Paying expired invoice must be refused (voided during reconciliation)
    const latePay = await payPost(
      new Request(`http://localhost:3000/api/v1/billing/invoices/${inv101.id}/pay`, {
        method: "POST",
        headers: { Cookie: owner101.cookie },
      }),
      { params: Promise.resolve({ invoiceId: inv101.id }) },
    );
    expect(latePay.status).toBe(409);
    expect(state.pool.heldCount).toBe(0);

    // Owner 102 claims the freed 100th place automatically
    const res102 = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { Cookie: owner102.cookie },
      }),
    );
    const inv102 = (await res102.json()).data.invoice;
    expect(inv102.couponCode).toBe("FOUNDING100");
    expect(inv102.discountPaise).toBe(74950);
    expect(state.pool.heldCount + state.pool.paidCount).toBe(100);
  });

  it("keeps a paid founding place permanently taken even after subscription expiry", async () => {
    seedPaidFoundingOrgs(99);
    const owner100 = await createOwnerTenant("PaidHolder");
    const owner101 = await createOwnerTenant("LateJoiner");

    // Owner 100 completes checkout & payment -> place converts permanently to paid
    const res100 = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { Cookie: owner100.cookie },
      }),
    );
    expect(res100.status).toBe(201);
    const body100 = (await res100.json()).data;
    expect(body100.invoice.status).toBe("paid");
    expect(body100.invoice.couponCode).toBe("FOUNDING100");
    expect(state.pool.paidCount).toBe(100);
    expect(state.pool.heldCount).toBe(0);

    // Fast-forward Owner 100's subscription past currentPeriodEnd so it expires
    const sub100 = state.subscriptions.find((s) => s.organizationId === owner100.orgId)!;
    sub100.currentPeriodEnd = new Date(Date.now() - 5000);

    const sum100AfterExpiry = await (
      await summaryGet(
        new Request("http://localhost:3000/api/v1/billing/summary", {
          headers: { Cookie: owner100.cookie },
        }),
      )
    ).json();
    expect(sum100AfterExpiry.data.subscription.status).toBe("expired");
    expect(sum100AfterExpiry.data.foundingPlacesTaken).toBe(100);
    expect(sum100AfterExpiry.data.foundingPlacesRemaining).toBe(0);

    // Paid place MUST remain permanently taken — Owner 101 gets standard pricing
    const res101 = await checkoutPost(
      new Request("http://localhost:3000/api/v1/billing/checkout", {
        method: "POST",
        headers: { Cookie: owner101.cookie },
      }),
    );
    const body101 = (await res101.json()).data;
    expect(body101.invoice.couponCode).toBeNull();
    expect(body101.invoice.discountPaise).toBe(0);
    expect(state.pool.paidCount).toBe(100);
    expect(state.pool.heldCount).toBe(0);
  });
});
