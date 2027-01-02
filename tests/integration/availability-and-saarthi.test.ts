import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AvailabilitySource,
  AvailabilityState,
  FuelCode,
  MembershipRole,
  MembershipStatus,
  SaarthiSyncStatus,
  SaarthiSyncType,
} from "@/db/schema/enums";
import { setSubscriptionEntitlementChecker } from "@/server/availability/eligibility.service";
import { resetServerEnvCache } from "@/server/config/env";
import { hashToken } from "@/server/lib/crypto";
import type { FuelId } from "@/types/domain";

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
  outlets: [] as {
    id: string;
    organizationId: string;
    businessEntityId: string;
    name: string;
    label: string;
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
    verificationStatus: "unverified" | "in_review" | "verified" | "action_required";
    createdAt: Date;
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
  availability: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    fuelCode: FuelCode;
    state: AvailabilityState;
    updatedByUserId: string | null;
    updateSource: AvailabilitySource;
    note: string | null;
    reportedAt: Date;
    updatedAt: Date;
  }[],
  availabilityLogs: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    fuelCode: FuelCode;
    previousState: AvailabilityState | null;
    newState: AvailabilityState;
    updatedByUserId: string | null;
    updateSource: AvailabilitySource;
    note: string | null;
    createdAt: Date;
  }[],
  saarthiSyncLogs: [] as {
    id: string;
    organizationId: string;
    outletId: string;
    syncType: SaarthiSyncType;
    eligible: boolean;
    payloadSnapshot: Record<string, unknown> | null;
    status: SaarthiSyncStatus;
    errorMessage: string | null;
    createdAt: Date;
  }[],
  redis: new Map<string, string>(),
};

function resetMem() {
  mem.users.length = 0;
  mem.orgs.length = 0;
  mem.outlets.length = 0;
  mem.memberships.length = 0;
  mem.sessions.length = 0;
  mem.availability.length = 0;
  mem.availabilityLogs.length = 0;
  mem.saarthiSyncLogs.length = 0;
  mem.redis.clear();
  setSubscriptionEntitlementChecker(async () => ({
    active: true,
    detail: "Subscription active",
  }));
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
      let deleted = 0;
      for (const k of keys) {
        if (mem.redis.delete(k)) deleted += 1;
      }
      return deleted;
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

vi.mock("@/server/documents/document.service", () => ({
  syncChecklistForOutlet: async () => undefined,
}));

vi.mock("@/server/entities/entity.repository", () => ({
  findBusinessEntityInOrg: async () => null,
}));

vi.mock("@/server/outlets/outlet.repository", () => ({
  listOutletsByOrg: async (orgId: string, permittedIds: string[] | null) =>
    mem.outlets.filter(
      (o) => o.organizationId === orgId && (!permittedIds || permittedIds.includes(o.id)),
    ),
  findOutletById: async (outletId: string) =>
    mem.outlets.find((o) => o.id === outletId) ?? null,
  findOutletByLabelInOrg: async (orgId: string, label: string) =>
    mem.outlets.find(
      (o) => o.organizationId === orgId && o.label.toLowerCase() === label.toLowerCase(),
    ) ?? null,
  updateOutletInOrg: async (
    orgId: string,
    outletId: string,
    patch: Partial<(typeof mem.outlets)[number]>,
  ) => {
    const idx = mem.outlets.findIndex(
      (o) => o.id === outletId && o.organizationId === orgId,
    );
    if (idx === -1) return null;
    mem.outlets[idx] = { ...mem.outlets[idx]!, ...patch, updatedAt: new Date() };
    return mem.outlets[idx]!;
  },
}));

vi.mock("@/server/availability/availability.repository", () => ({
  findOrganizationById: async (orgId: string) =>
    mem.orgs.find((o) => o.id === orgId) ?? null,
  findOutletWithOrganizationById: async (outletId: string) => {
    const outlet = mem.outlets.find((o) => o.id === outletId);
    if (!outlet) return null;
    const organization = mem.orgs.find((o) => o.id === outlet.organizationId);
    if (!organization) return null;
    return { outlet, organization };
  },
  listEligibleOutletsWithOrganizations: async () => {
    return mem.outlets
      .filter(
        (o) =>
          o.verificationStatus === "verified" &&
          o.saarthiVisibilityEnabled &&
          o.isOpen &&
          o.latitude !== null &&
          o.longitude !== null,
      )
      .map((outlet) => ({
        outlet,
        organization: mem.orgs.find((org) => org.id === outlet.organizationId)!,
      }))
      .filter((pair) => pair.organization && pair.organization.status === "active");
  },
  listAvailabilityRowsForOutlet: async (outletId: string) =>
    mem.availability.filter((r) => r.outletId === outletId),
  listAvailabilityRowsForOutlets: async (outletIds: string[]) =>
    mem.availability.filter((r) => outletIds.includes(r.outletId)),
  listAvailabilityLogsForOutlet: async (outletId: string, limit = 30) =>
    mem.availabilityLogs
      .filter((l) => l.outletId === outletId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((log) => ({
        log,
        updatedByName: mem.users.find((u) => u.id === log.updatedByUserId)?.name ?? null,
      })),
  listSaarthiSyncLogsForOutlet: async (outletId: string, limit = 20) =>
    mem.saarthiSyncLogs
      .filter((l) => l.outletId === outletId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit),
  upsertAvailabilityAndLogTx: async (params: {
    organizationId: string;
    outletId: string;
    updatedByUserId: string | null;
    updateSource: AvailabilitySource;
    reportedAt: Date;
    updates: Array<{
      fuelCode: FuelCode;
      previousState: AvailabilityState | null;
      newState: AvailabilityState;
      note: string | null;
    }>;
  }) => {
    for (const item of params.updates) {
      const idx = mem.availability.findIndex(
        (r) => r.outletId === params.outletId && r.fuelCode === item.fuelCode,
      );
      if (idx === -1) {
        mem.availability.push({
          id: crypto.randomUUID(),
          organizationId: params.organizationId,
          outletId: params.outletId,
          fuelCode: item.fuelCode,
          state: item.newState,
          updatedByUserId: params.updatedByUserId,
          updateSource: params.updateSource,
          note: item.note,
          reportedAt: params.reportedAt,
          updatedAt: params.reportedAt,
        });
      } else {
        mem.availability[idx] = {
          ...mem.availability[idx]!,
          state: item.newState,
          updatedByUserId: params.updatedByUserId,
          updateSource: params.updateSource,
          note: item.note,
          reportedAt: params.reportedAt,
          updatedAt: params.reportedAt,
        };
      }
      mem.availabilityLogs.push({
        id: crypto.randomUUID(),
        organizationId: params.organizationId,
        outletId: params.outletId,
        fuelCode: item.fuelCode,
        previousState: item.previousState,
        newState: item.newState,
        updatedByUserId: params.updatedByUserId,
        updateSource: params.updateSource,
        note: item.note,
        createdAt: params.reportedAt,
      });
    }
  },
  insertSaarthiSyncLog: async (params: {
    organizationId: string;
    outletId: string;
    syncType: SaarthiSyncType;
    eligible: boolean;
    payloadSnapshot: Record<string, unknown> | null;
    status: SaarthiSyncStatus;
    errorMessage?: string | null;
  }) => {
    const row = {
      id: crypto.randomUUID(),
      organizationId: params.organizationId,
      outletId: params.outletId,
      syncType: params.syncType,
      eligible: params.eligible,
      payloadSnapshot: params.payloadSnapshot,
      status: params.status,
      errorMessage: params.errorMessage ?? null,
      createdAt: new Date(),
    };
    mem.saarthiSyncLogs.push(row);
    return row;
  },
}));

import { GET as availabilityGet, POST as availabilityPost } from "@/app/api/v1/outlets/[outletId]/availability/route";
import { GET as saarthiStatusGet } from "@/app/api/v1/outlets/[outletId]/saarthi-status/route";
import { PATCH as outletPatch } from "@/app/api/v1/outlets/[outletId]/route";
import { GET as saarthiFeedGet } from "@/app/api/v1/saarthi/outlets/route";
import { GET as saarthiSingleGet } from "@/app/api/v1/saarthi/outlets/[outletId]/route";
import { signSessionJwt } from "@/server/auth/jwt";

const SAARTHI_KEY = "vx_saarthi_test_key_at_least_16_chars";

async function createSessionCookieForUser(userId: string) {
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
  const attendantId = crypto.randomUUID();
  const hrId = crypto.randomUUID();
  const acctId = crypto.randomUUID();
  const otherOwnerId = crypto.randomUUID();

  const liveOutletId = crypto.randomUUID();
  const unverifiedOutletId = crypto.randomUUID();
  const otherOutletId = crypto.randomUUID();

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
      id: attendantId,
      name: "Vikram Attendant",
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
      id: hrId,
      name: "Meera HR",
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
      id: acctId,
      name: "Rakesh Accountant",
      email: null,
      mobile: "+919844066778",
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
      name: "Other Tenant Owner",
      email: "other@example.com",
      mobile: "+919855077889",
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
      name: "Arjun Fuels",
      status: "active",
      foundingOfferClaimed: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: otherOrgId,
      ownerUserId: otherOwnerId,
      name: "Other Fuels",
      status: "active",
      foundingOfferClaimed: false,
      createdAt: now,
      updatedAt: now,
    },
  );

  mem.outlets.push(
    {
      id: liveOutletId,
      organizationId: orgId,
      businessEntityId: crypto.randomUUID(),
      name: "Highway Outlet · NH-48",
      label: "Highway",
      omcBrand: "IOCL",
      address: "NH-48, Sector 37, Gurugram",
      city: "Gurugram",
      state: "Haryana",
      pincode: "122001",
      latitude: 28.4421,
      longitude: 77.0185,
      hours: "Open · 24 hours",
      fuels: ["petrol", "diesel", "ev"],
      facilities: ["Air & Water", "UPI Payments"],
      isOpen: true,
      saarthiVisibilityEnabled: true,
      verificationStatus: "verified",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: unverifiedOutletId,
      organizationId: orgId,
      businessEntityId: crypto.randomUUID(),
      name: "City Outlet · Baner",
      label: "City",
      omcBrand: "BPCL",
      address: "Baner Road, Pune",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411045",
      latitude: 18.559,
      longitude: 73.7868,
      hours: "Open · 6 am – 11 pm",
      fuels: ["petrol", "diesel"],
      facilities: ["UPI Payments"],
      isOpen: true,
      saarthiVisibilityEnabled: true,
      verificationStatus: "in_review",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: otherOutletId,
      organizationId: otherOrgId,
      businessEntityId: crypto.randomUUID(),
      name: "Competitor Station",
      label: "Competitor",
      omcBrand: "HPCL",
      address: "MG Road, Jaipur",
      city: "Jaipur",
      state: "Rajasthan",
      pincode: "302001",
      latitude: 26.9124,
      longitude: 75.7873,
      hours: "Open · 24 hours",
      fuels: ["petrol"],
      facilities: [],
      isOpen: true,
      saarthiVisibilityEnabled: true,
      verificationStatus: "verified",
      createdAt: now,
      updatedAt: now,
    },
  );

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
      userId: attendantId,
      outletId: liveOutletId,
      role: "Fuel attendant",
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: crypto.randomUUID(),
      organizationId: orgId,
      userId: hrId,
      outletId: null,
      role: "HR",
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
      organizationId: otherOrgId,
      userId: otherOwnerId,
      outletId: null,
      role: "Owner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    },
  );

  return {
    ownerId,
    attendantId,
    hrId,
    acctId,
    otherOwnerId,
    liveOutletId,
    unverifiedOutletId,
    otherOutletId,
  };
}

describe("Phase 4 Availability Management & Saarthi Integration API", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test";
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-chars-long";
    process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
    process.env.SAARTHI_API_KEY = SAARTHI_KEY;
    resetServerEnvCache();
  });

  beforeEach(() => {
    resetMem();
  });

  it("enforces RBAC, persists fuel updates & Confirm all unchanged without promoting unknown, and invalidates Saarthi Redis cache", async () => {
    const f = seedFixture();
    const ownerCookie = await createSessionCookieForUser(f.ownerId);
    const attendantCookie = await createSessionCookieForUser(f.attendantId);
    const hrCookie = await createSessionCookieForUser(f.hrId);
    const acctCookie = await createSessionCookieForUser(f.acctId);

    // 1. Missing or invalid X-Saarthi-Api-Key returns 401
    const unauthFeed = await saarthiFeedGet(new Request("http://localhost:3000/api/v1/saarthi/outlets"));
    expect(unauthFeed.status).toBe(401);

    const badKeyFeed = await saarthiFeedGet(
      new Request("http://localhost:3000/api/v1/saarthi/outlets", {
        headers: { "x-saarthi-api-key": "wrong-key" },
      }),
    );
    expect(badKeyFeed.status).toBe(401);

    // 2. Fuel attendant updates petrol on assigned outlet (succeeds)
    const attUpdateRes = await availabilityPost(
      new Request(`http://localhost:3000/api/v1/outlets/${f.liveOutletId}/availability`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: attendantCookie },
        body: JSON.stringify({
          fuelCode: "petrol",
          state: "available",
          note: "All MS nozzles active",
          source: "attendant_app",
        }),
      }),
      { params: Promise.resolve({ outletId: f.liveOutletId }) },
    );
    expect(attUpdateRes.status).toBe(200);
    const { data: attBody } = await attUpdateRes.json();
    expect(attBody.fuels.find((x: { fuelCode: string }) => x.fuelCode === "petrol")).toMatchObject({
      state: "available",
      freshness: "fresh",
      updateSource: "attendant_app",
    });
    expect(attBody.fuels.find((x: { fuelCode: string }) => x.fuelCode === "ev")).toMatchObject({
      state: "unknown",
      freshness: "unknown",
    });

    // 3. HR and Accountant are strictly blocked with 403 on availability writes
    for (const cookie of [hrCookie, acctCookie]) {
      const blocked = await availabilityPost(
        new Request(`http://localhost:3000/api/v1/outlets/${f.liveOutletId}/availability`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Cookie: cookie },
          body: JSON.stringify({ fuelCode: "diesel", state: "available" }),
        }),
        { params: Promise.resolve({ outletId: f.liveOutletId }) },
      );
      expect(blocked.status).toBe(403);
    }

    // 4. Cross-tenant outlet access is blocked with 404
    const crossTenantGet = await availabilityGet(
      new Request(`http://localhost:3000/api/v1/outlets/${f.otherOutletId}/availability`, {
        headers: { Cookie: ownerCookie },
      }),
      { params: Promise.resolve({ outletId: f.otherOutletId }) },
    );
    expect(crossTenantGet.status).toBe(404);

    // 5. Confirm all unchanged refreshes known fuels and leaves unknown fuels ("diesel", "ev") untouched
    const confirmAllRes = await availabilityPost(
      new Request(`http://localhost:3000/api/v1/outlets/${f.liveOutletId}/availability`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: ownerCookie },
        body: JSON.stringify({ mode: "confirm_all", source: "owner_portal" }),
      }),
      { params: Promise.resolve({ outletId: f.liveOutletId }) },
    );
    expect(confirmAllRes.status).toBe(200);
    const { data: confirmBody } = await confirmAllRes.json();
    expect(confirmBody.fuels.find((x: { fuelCode: string }) => x.fuelCode === "diesel").state).toBe(
      "unknown",
    );
    expect(confirmBody.logs[0]).toMatchObject({
      fuelCode: "petrol",
      newState: "available",
      note: "Confirmed unchanged",
      updateSource: "owner_portal",
    });

    // 6. Saarthi status endpoint returns 6 conditions & recent sync logs
    const statusRes = await saarthiStatusGet(
      new Request(`http://localhost:3000/api/v1/outlets/${f.liveOutletId}/saarthi-status`, {
        headers: { Cookie: ownerCookie },
      }),
      { params: Promise.resolve({ outletId: f.liveOutletId }) },
    );
    expect(statusRes.status).toBe(200);
    const { data: statusBody } = await statusRes.json();
    expect(statusBody.eligible).toBe(true);
    expect(statusBody.conditions).toHaveLength(6);
    expect(statusBody.syncLogs.length).toBeGreaterThanOrEqual(2);

    // 7. Saarthi feed returns eligible outlets (excludes unverified City Outlet) and caches in Redis
    const feedRes = await saarthiFeedGet(
      new Request("http://localhost:3000/api/v1/saarthi/outlets", {
        headers: { "x-saarthi-api-key": SAARTHI_KEY },
      }),
    );
    expect(feedRes.status).toBe(200);
    const { data: feedBody } = await feedRes.json();
    const returnedIds = feedBody.outlets.map((o: { outlet_id: string }) => o.outlet_id);
    expect(returnedIds).toContain(f.liveOutletId);
    expect(returnedIds).not.toContain(f.unverifiedOutletId);
    expect(mem.redis.has("saarthi:outlets:public")).toBe(true);

    // Zero PII / documents / staff in serialized Saarthi feed
    const serialized = JSON.stringify(feedBody);
    expect(serialized).not.toContain("arjun@example.com");
    expect(serialized).not.toContain("9811011223");
    expect(serialized).not.toContain("Vikram Attendant");
    expect(serialized).not.toContain("pan");

    // 8. Turning Saarthi visibility off invalidates cache and removes outlet immediately (404 on single)
    const toggleOffRes = await outletPatch(
      new Request(`http://localhost:3000/api/v1/outlets/${f.liveOutletId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: ownerCookie },
        body: JSON.stringify({ saarthiVisibilityEnabled: false }),
      }),
      { params: Promise.resolve({ outletId: f.liveOutletId }) },
    );
    expect(toggleOffRes.status).toBe(200);
    expect(mem.redis.has("saarthi:outlets:public")).toBe(false);

    const feedAfterOff = await saarthiFeedGet(
      new Request("http://localhost:3000/api/v1/saarthi/outlets", {
        headers: { "x-saarthi-api-key": SAARTHI_KEY },
      }),
    );
    const { data: afterOffBody } = await feedAfterOff.json();
    expect(
      afterOffBody.outlets.map((o: { outlet_id: string }) => o.outlet_id),
    ).not.toContain(f.liveOutletId);

    const singleAfterOff = await saarthiSingleGet(
      new Request(`http://localhost:3000/api/v1/saarthi/outlets/${f.liveOutletId}`, {
        headers: { "x-saarthi-api-key": SAARTHI_KEY },
      }),
      { params: Promise.resolve({ outletId: f.liveOutletId }) },
    );
    expect(singleAfterOff.status).toBe(404);
  });
});
