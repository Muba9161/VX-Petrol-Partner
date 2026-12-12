import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  evaluateSaarthiEligibilityForOutlet,
  evaluateSubscriptionEntitlementRow,
  isSubscriptionCurrentlyActive,
  setSubscriptionEntitlementChecker,
} from "@/server/availability/eligibility.service";
import { getSaarthiPublicOutletById, getSaarthiPublicOutlets } from "@/server/availability/saarthi.service";
import { resetServerEnvCache } from "@/server/config/env";
import type { FuelId } from "@/types/domain";

const mem = {
  orgs: [] as { id: string; name: string; status: "active" | "suspended" }[],
  outlets: [] as {
    id: string;
    organizationId: string;
    name: string;
    omcBrand: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    latitude: number | null;
    longitude: number | null;
    hours: string;
    fuels: FuelId[];
    facilities: string[];
    isOpen: boolean;
    saarthiVisibilityEnabled: boolean;
    verificationStatus: "verified";
    updatedAt: Date;
  }[],
  subs: [] as {
    id: string;
    organizationId: string;
    planCode: "founding_100" | "standard";
    status: "active" | "trialing" | "past_due" | "canceled" | "incomplete" | "expired";
    outletQuantity: number;
    unitPricePaise: number;
    foundingDiscountCyclesRemaining: number;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
  }[],
  redis: new Map<string, string>(),
};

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

vi.mock("@/server/billing/billing.repository", () => ({
  findSubscriptionByOrgId: async (orgId: string) =>
    mem.subs.find((s) => s.organizationId === orgId) ?? null,
  markSubscriptionExpiredIfElapsed: async (subId: string, now = new Date()) => {
    const sub = mem.subs.find(
      (s) =>
        s.id === subId &&
        (s.status === "active" || s.status === "trialing") &&
        s.currentPeriodEnd.getTime() <= now.getTime(),
    );
    if (!sub) return null;
    sub.status = "expired";
    return sub;
  },
}));

vi.mock("@/server/availability/availability.repository", () => ({
  listEligibleOutletsWithOrganizations: async () =>
    mem.outlets.map((outlet) => ({
      outlet,
      organization: mem.orgs.find((o) => o.id === outlet.organizationId)!,
    })),
  findOutletWithOrganizationById: async (outletId: string) => {
    const outlet = mem.outlets.find((o) => o.id === outletId);
    if (!outlet) return null;
    const organization = mem.orgs.find((o) => o.id === outlet.organizationId)!;
    return { outlet, organization };
  },
  listAvailabilityRowsForOutlets: async () => [],
  listAvailabilityRowsForOutlet: async () => [],
  insertSaarthiSyncLog: async () => undefined,
}));

describe("subscription period expiry & Saarthi cache boundaries", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test";
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-chars-long";
    process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
    resetServerEnvCache();
  });

  beforeEach(() => {
    mem.orgs.length = 0;
    mem.outlets.length = 0;
    mem.subs.length = 0;
    mem.redis.clear();
    setSubscriptionEntitlementChecker(null);
  });

  it("treats active/trialing subscriptions as inactive the instant currentPeriodEnd <= now (zero grace period)", () => {
    const now = new Date("2026-12-12T12:00:00.000Z");

    expect(
      isSubscriptionCurrentlyActive(
        { status: "active", currentPeriodEnd: new Date("2026-12-12T12:00:00.001Z") },
        now,
      ),
    ).toBe(true);

    expect(
      isSubscriptionCurrentlyActive(
        { status: "active", currentPeriodEnd: new Date("2026-12-12T12:00:00.000Z") },
        now,
      ),
    ).toBe(false);

    expect(
      evaluateSubscriptionEntitlementRow(
        {
          status: "trialing",
          planCode: "standard",
          currentPeriodEnd: new Date("2026-12-12T11:59:59.000Z"),
        },
        now,
      ),
    ).toMatchObject({
      active: false,
      expired: true,
      detail: "Subscription expired — renew in Billing",
    });
  });

  it("evicts expired outlets from cached Saarthi list and single-outlet responses with zero grace period", async () => {
    const orgId = crypto.randomUUID();
    const outletId = crypto.randomUUID();
    const subId = crypto.randomUUID();

    mem.orgs.push({ id: orgId, name: "Lucknow Fuel Hub", status: "active" });
    mem.outlets.push({
      id: outletId,
      organizationId: orgId,
      name: "Gomti Outlet",
      omcBrand: "IOCL",
      address: "Gomti Nagar, Lucknow",
      city: "Lucknow",
      state: "Uttar Pradesh",
      pincode: "226010",
      latitude: 26.8467,
      longitude: 80.9462,
      hours: "Open · 24 hours",
      fuels: ["petrol", "diesel"],
      facilities: [],
      isOpen: true,
      saarthiVisibilityEnabled: true,
      verificationStatus: "verified",
      updatedAt: new Date(),
    });
    mem.subs.push({
      id: subId,
      organizationId: orgId,
      planCode: "founding_100",
      status: "active",
      outletQuantity: 1,
      unitPricePaise: 149900,
      foundingDiscountCyclesRemaining: 11,
      currentPeriodStart: new Date(Date.now() - 29 * 24 * 60 * 60 * 1000),
      currentPeriodEnd: new Date(Date.now() + 10_000),
    });

    // Warm caches while subscription still has 10 seconds remaining
    const listBefore = await getSaarthiPublicOutlets({ page: 1, limit: 50 });
    expect(listBefore.outlets).toHaveLength(1);
    const singleBefore = await getSaarthiPublicOutletById(outletId);
    expect(singleBefore.outlet_id).toBe(outletId);
    expect(mem.redis.has("saarthi:outlets:public")).toBe(true);

    // Move period end into the past (simulate time passing beyond currentPeriodEnd)
    mem.subs[0]!.currentPeriodEnd = new Date(Date.now() - 1000);
    // Also update the cached earliestExpiryAt as if wall-clock crossed the boundary without waiting
    const cachedRaw = JSON.parse(mem.redis.get("saarthi:outlets:public")!);
    cachedRaw.earliestExpiryAt = new Date(Date.now() - 1000).toISOString();
    mem.redis.set("saarthi:outlets:public", JSON.stringify(cachedRaw));

    const singleCachedRaw = JSON.parse(mem.redis.get(`saarthi:outlet:public:${outletId}`)!);
    singleCachedRaw.expiresAt = new Date(Date.now() - 1000).toISOString();
    mem.redis.set(`saarthi:outlet:public:${outletId}`, JSON.stringify(singleCachedRaw));

    // Even with cached Redis rows present, expired period yields empty feed & 404 single outlet
    const listAfter = await getSaarthiPublicOutlets({ page: 1, limit: 50 });
    expect(listAfter.outlets).toHaveLength(0);
    expect(mem.subs[0]!.status).toBe("expired");

    await expect(getSaarthiPublicOutletById(outletId)).rejects.toThrow(
      "Outlet is not available on Saarthi.",
    );

    const gateEval = await evaluateSaarthiEligibilityForOutlet({
      organization: mem.orgs[0]!,
      outlet: mem.outlets[0]!,
    });
    expect(gateEval.eligible).toBe(false);
    expect(gateEval.conditions.find((c) => c.key === "subscription_active")?.ok).toBe(false);
  });
});
