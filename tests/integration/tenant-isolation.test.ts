import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { InviteAcceptAccount } from "@/server/auth/auth.types";
import { resetServerEnvCache } from "@/server/config/env";
import { hashToken } from "@/server/lib/crypto";

// Stateful in-memory backing store simulating PostgreSQL + Redis for route handler integration tests
interface StoreUser {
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
}
interface StoreOrg {
  id: string;
  ownerUserId: string;
  name: string;
  status: "active" | "suspended";
  foundingOfferClaimed: boolean;
  createdAt: Date;
  updatedAt: Date;
}
interface StoreEntity {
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
}
interface StoreOutlet {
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
  fuels: ("petrol" | "diesel" | "cng")[];
  facilities: string[];
  isOpen: boolean;
  saarthiVisibilityEnabled: boolean;
  verificationStatus: "unverified" | "in_review" | "verified" | "action_required";
  createdAt: Date;
  updatedAt: Date;
}
interface StoreMembership {
  id: string;
  organizationId: string;
  userId: string;
  outletId: string | null;
  role: "Owner" | "General manager" | "Outlet manager" | "Supervisor" | "Fuel attendant" | "HR" | "Accountant";
  status: "invited" | "active" | "deactivated";
  createdAt: Date;
  updatedAt: Date;
}
interface StoreSession {
  id: string;
  userId: string;
  tokenJti: string;
  expiresAt: Date;
  revokedAt: Date | null;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
}
interface StoreInvite {
  id: string;
  organizationId: string;
  outletId: string | null;
  name: string;
  mobile: string;
  role: StoreMembership["role"];
  tokenHash: string;
  invitedByUserId: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
}

const mem = {
  users: [] as StoreUser[],
  orgs: [] as StoreOrg[],
  entities: [] as StoreEntity[],
  outlets: [] as StoreOutlet[],
  memberships: [] as StoreMembership[],
  sessions: [] as StoreSession[],
  invites: [] as StoreInvite[],
  sessionCache: new Map<string, { userId: string; status: "active" | "revoked" }>(),
  auditLogs: [] as Record<string, unknown>[],
};

vi.mock("@/server/audit/audit.service", () => ({
  recordAudit: vi.fn(async (input: Record<string, unknown>) => {
    mem.auditLogs.push(input);
  }),
}));

vi.mock("@/server/redis/session.cache", () => ({
  cacheActiveSession: vi.fn(async (jti: string, userId: string) => {
    mem.sessionCache.set(jti, { userId, status: "active" });
  }),
  getCachedSession: vi.fn(async (jti: string) => mem.sessionCache.get(jti) ?? null),
  markSessionRevokedInCache: vi.fn(async (jti: string, userId: string) => {
    mem.sessionCache.set(jti, { userId, status: "revoked" });
  }),
}));

// Sign-in rate limits are covered in auth-rate-limits.test.ts; every attempt here is the first.
vi.mock("@/server/redis/client", () => ({
  getRedis: () => ({ incr: async () => 1, expire: async () => 1, del: async () => 1, decr: async () => 0 }),
}));

vi.mock("@/server/auth/auth.repository", () => ({
  findUserByEmail: vi.fn(async (email: string) =>
    mem.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null,
  ),
  findUserByMobile: vi.fn(async (mobile: string) =>
    mem.users.find((u) => u.mobile === mobile) ?? null,
  ),
  findUserById: vi.fn(async (id: string) =>
    mem.users.find((u) => u.id === id) ?? null,
  ),
  createOwnerAccountTx: vi.fn(async (params: {
    name: string;
    email: string;
    mobile: string;
    passwordHash: string;
    organizationName: string;
  }) => {
    const now = new Date();
    const user: StoreUser = {
      id: crypto.randomUUID(),
      name: params.name,
      email: params.email,
      mobile: params.mobile,
      passwordHash: params.passwordHash,
      systemRole: "USER",
      emailVerifiedAt: null,
      mobileVerifiedAt: null,
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    const org: StoreOrg = {
      id: crypto.randomUUID(),
      ownerUserId: user.id,
      name: params.organizationName,
      status: "active",
      foundingOfferClaimed: false,
      createdAt: now,
      updatedAt: now,
    };
    const membership: StoreMembership = {
      id: crypto.randomUUID(),
      organizationId: org.id,
      userId: user.id,
      outletId: null,
      role: "Owner",
      status: "active",
      createdAt: now,
      updatedAt: now,
    };
    mem.users.push(user);
    mem.orgs.push(org);
    mem.memberships.push(membership);
    return { user, organization: org, membership };
  }),
  insertSession: vi.fn(async (params: Omit<StoreSession, "id" | "revokedAt" | "createdAt">) => {
    const s: StoreSession = {
      id: crypto.randomUUID(),
      ...params,
      revokedAt: null,
      createdAt: new Date(),
    };
    mem.sessions.push(s);
    return s;
  }),
  findSessionByJti: vi.fn(async (jti: string) =>
    mem.sessions.find((s) => s.tokenJti === jti) ?? null,
  ),
  revokeSessionByJti: vi.fn(async (jti: string) => {
    const s = mem.sessions.find((x) => x.tokenJti === jti && !x.revokedAt);
    if (!s) return null;
    s.revokedAt = new Date();
    return s.userId;
  }),
  revokeAllUserSessions: vi.fn(async (userId: string) => {
    const jtis: string[] = [];
    for (const s of mem.sessions) {
      if (s.userId === userId && !s.revokedAt) {
        s.revokedAt = new Date();
        jtis.push(s.tokenJti);
      }
    }
    return jtis;
  }),
  updateUserPassword: vi.fn(async (userId: string, passwordHash: string) => {
    const u = mem.users.find((x) => x.id === userId);
    if (u) u.passwordHash = passwordHash;
  }),
  loadUserTenantContext: vi.fn(async (userId: string) => {
    const memberships = mem.memberships.filter(
      (m) => m.userId === userId && m.status === "active",
    );
    if (memberships.length === 0) {
      const org = mem.orgs.find((o) => o.ownerUserId === userId) ?? null;
      return { organization: org, memberships: [] };
    }
    const orgId = memberships[0]!.organizationId;
    const org = mem.orgs.find((o) => o.id === orgId) ?? null;
    return {
      organization: org,
      memberships: memberships.filter((m) => m.organizationId === orgId),
    };
  }),
  findInviteWithContextByHash: vi.fn(async (tokenHash: string) => {
    const invite = mem.invites.find((i) => i.tokenHash === tokenHash);
    if (!invite) return null;
    const org = mem.orgs.find((o) => o.id === invite.organizationId)!;
    const outlet = invite.outletId
      ? mem.outlets.find((o) => o.id === invite.outletId) ?? null
      : null;
    return {
      invite,
      organizationName: org.name,
      outletName: outlet?.name ?? null,
    };
  }),
  acceptInviteTx: vi.fn(async (params: {
    inviteId: string;
    organizationId: string;
    outletId: string | null;
    name: string;
    mobile: string;
    role: StoreMembership["role"];
    account: InviteAcceptAccount;
  }) => {
    const now = new Date();
    const existing = mem.users.find((u) => u.mobile === params.mobile);
    let user: StoreUser;
    if (params.account.kind === "existing") {
      if (!existing || existing.id !== params.account.userId) return null;
      user = existing;
    } else {
      if (existing) return null;
      user = {
        id: crypto.randomUUID(),
        name: params.name,
        email: null,
        mobile: params.mobile,
        passwordHash: params.account.passwordHash,
        systemRole: "USER",
        emailVerifiedAt: null,
        mobileVerifiedAt: now,
        status: "active",
        createdAt: now,
        updatedAt: now,
      };
      mem.users.push(user);
    }
    mem.memberships.push({
      id: crypto.randomUUID(),
      organizationId: params.organizationId,
      userId: user.id,
      outletId: params.outletId,
      role: params.role,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    const inv = mem.invites.find((i) => i.id === params.inviteId);
    if (inv) inv.acceptedAt = now;
    return user;
  }),
}));

vi.mock("@/server/entities/entity.repository", () => ({
  listBusinessEntitiesByOrg: vi.fn(async (orgId: string) =>
    mem.entities.filter((e) => e.organizationId === orgId),
  ),
  findBusinessEntityInOrg: vi.fn(async (orgId: string, entityId: string) =>
    mem.entities.find((e) => e.id === entityId && e.organizationId === orgId) ?? null,
  ),
  findBusinessEntityByPanHash: vi.fn(async (orgId: string, panHash: string) =>
    mem.entities.find((e) => e.organizationId === orgId && e.panHash === panHash) ?? null,
  ),
  insertBusinessEntity: vi.fn(async (params: Omit<StoreEntity, "id" | "createdAt" | "updatedAt">) => {
    const now = new Date();
    const row: StoreEntity = { id: crypto.randomUUID(), ...params, createdAt: now, updatedAt: now };
    mem.entities.push(row);
    return row;
  }),
  updateBusinessEntityInOrg: vi.fn(async (orgId: string, entityId: string, patch: Partial<StoreEntity>) => {
    const row = mem.entities.find((e) => e.id === entityId && e.organizationId === orgId);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: new Date() });
    return row;
  }),
}));

vi.mock("@/server/documents/document.service", () => ({
  syncChecklistForOutlet: vi.fn(async () => undefined),
}));

vi.mock("@/server/outlets/outlet.repository", () => ({
  listOutletsByOrg: vi.fn(async (orgId: string, permittedIds: string[] | null) =>
    mem.outlets.filter(
      (o) => o.organizationId === orgId && (permittedIds === null || permittedIds.includes(o.id)),
    ),
  ),
  listOutletsByEntityInOrg: vi.fn(async (orgId: string, entityId: string) =>
    mem.outlets.filter((o) => o.organizationId === orgId && o.businessEntityId === entityId),
  ),
  findOutletById: vi.fn(async (outletId: string) =>
    mem.outlets.find((o) => o.id === outletId) ?? null,
  ),
  findOutletByLabelInOrg: vi.fn(async (orgId: string, label: string) =>
    mem.outlets.find(
      (o) => o.organizationId === orgId && o.label.toLowerCase() === label.toLowerCase(),
    ) ?? null,
  ),
  insertOutlet: vi.fn(async (params: Omit<StoreOutlet, "id" | "saarthiVisibilityEnabled" | "verificationStatus" | "createdAt" | "updatedAt">) => {
    const now = new Date();
    const row: StoreOutlet = {
      id: crypto.randomUUID(),
      ...params,
      saarthiVisibilityEnabled: false,
      verificationStatus: "unverified",
      createdAt: now,
      updatedAt: now,
    };
    mem.outlets.push(row);
    return row;
  }),
  updateOutletInOrg: vi.fn(async (orgId: string, outletId: string, patch: Partial<StoreOutlet>) => {
    const row = mem.outlets.find((o) => o.id === outletId && o.organizationId === orgId);
    if (!row) return null;
    Object.assign(row, patch, { updatedAt: new Date() });
    return row;
  }),
}));

vi.mock("@/server/admin/admin.repository", () => ({
  queryOrganizationsDirectory: vi.fn(async ({ q, page, limit }: { q: string; page: number; limit: number }) => {
    const filtered = mem.orgs.filter((o) =>
      !q || o.name.toLowerCase().includes(q.toLowerCase()),
    );
    return {
      items: filtered.slice((page - 1) * limit, page * limit).map((o) => ({
        id: o.id,
        name: o.name,
        status: o.status,
        foundingOfferClaimed: o.foundingOfferClaimed,
        createdAt: o.createdAt.toISOString(),
        ownerName: mem.users.find((u) => u.id === o.ownerUserId)?.name ?? "Owner",
        ownerEmail: mem.users.find((u) => u.id === o.ownerUserId)?.email ?? null,
        ownerMobile: mem.users.find((u) => u.id === o.ownerUserId)?.mobile ?? "",
        outletCount: mem.outlets.filter((x) => x.organizationId === o.id).length,
        entityCount: mem.entities.filter((x) => x.organizationId === o.id).length,
      })),
      total: filtered.length,
      page,
      limit,
    };
  }),
  queryOutletsDirectory: vi.fn(async ({ q, page, limit }: { q: string; page: number; limit: number }) => {
    const filtered = mem.outlets.filter((o) =>
      !q || o.name.toLowerCase().includes(q.toLowerCase()) || o.city.toLowerCase().includes(q.toLowerCase()),
    );
    return {
      items: filtered.slice((page - 1) * limit, page * limit).map((o) => ({
        id: o.id,
        name: o.name,
        label: o.label,
        omcBrand: o.omcBrand,
        city: o.city,
        state: o.state,
        pincode: o.pincode,
        isOpen: o.isOpen,
        saarthiVisibilityEnabled: o.saarthiVisibilityEnabled,
        verificationStatus: o.verificationStatus,
        createdAt: o.createdAt.toISOString(),
        organizationId: o.organizationId,
        organizationName: mem.orgs.find((x) => x.id === o.organizationId)?.name ?? "",
        entityLegalName: mem.entities.find((x) => x.id === o.businessEntityId)?.legalName ?? "",
        entityType: mem.entities.find((x) => x.id === o.businessEntityId)?.entityType ?? "pvt_ltd",
      })),
      total: filtered.length,
      page,
      limit,
    };
  }),
}));

import { POST as registerPost } from "@/app/api/v1/auth/register/route";
import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { GET as meGet } from "@/app/api/v1/auth/me/route";
import {
  GET as invitePreviewGet,
  POST as inviteAcceptPost,
} from "@/app/api/v1/auth/invite/accept/route";
import { GET as entitiesGet, POST as entitiesPost } from "@/app/api/v1/entities/route";
import { GET as outletsGet, POST as outletsPost } from "@/app/api/v1/outlets/route";
import { GET as outletGet, PATCH as outletPatch } from "@/app/api/v1/outlets/[outletId]/route";
import { GET as adminOrgsGet } from "@/app/api/v1/admin/organizations/route";
import { GET as adminOutletsGet } from "@/app/api/v1/admin/outlets/route";

function extractSessionCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") ?? "";
  const match = /pp_session=([^;]+)/.exec(raw);
  if (!match) throw new Error("Missing pp_session cookie in response");
  return `pp_session=${match[1]}`;
}

function jsonRequest(url: string, method: string, body?: unknown, cookie?: string): Request {
  return new Request(url, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
  process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
  resetServerEnvCache();
});

beforeEach(() => {
  mem.users.length = 0;
  mem.orgs.length = 0;
  mem.entities.length = 0;
  mem.outlets.length = 0;
  mem.memberships.length = 0;
  mem.sessions.length = 0;
  mem.invites.length = 0;
  mem.sessionCache.clear();
  mem.auditLogs.length = 0;
});

describe("Cross-tenant isolation, RBAC & admin gating integration", () => {
  it("prevents Tenant A from reading, creating against, or mutating Tenant B entities & outlets", async () => {
    const regA = await registerPost(
      jsonRequest("http://localhost/api/v1/auth/register", "POST", {
        name: "Tenant A Owner",
        email: "ownerA@example.in",
        mobile: "9811011111",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    expect(regA.status).toBe(201);
    const cookieA = extractSessionCookie(regA);
    expect(regA.headers.get("set-cookie")).toContain("HttpOnly");
    expect(regA.headers.get("set-cookie")?.toLowerCase()).toContain("samesite=lax");

    const regB = await registerPost(
      jsonRequest("http://localhost/api/v1/auth/register", "POST", {
        name: "Tenant B Owner",
        email: "ownerB@example.in",
        mobile: "9822022222",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    expect(regB.status).toBe(201);
    const cookieB = extractSessionCookie(regB);

    const entARes = await entitiesPost(
      jsonRequest(
        "http://localhost/api/v1/entities",
        "POST",
        {
          legalName: "Alpha Fuels Pvt Ltd",
          entityType: "pvt_ltd",
          pan: "AABCA1111A",
        },
        cookieA,
      ),
    );
    expect(entARes.status).toBe(201);
    const entA = (await entARes.json()).data;
    expect(entA.panMasked).toBe("AABCA****A");
    expect(entA.panEncrypted).toBeUndefined();

    const entBRes = await entitiesPost(
      jsonRequest(
        "http://localhost/api/v1/entities",
        "POST",
        {
          legalName: "Beta Fuels LLP",
          entityType: "llp",
          pan: "AABCB2222B",
        },
        cookieB,
      ),
    );
    expect(entBRes.status).toBe(201);
    const entB = (await entBRes.json()).data;

    const outletARes = await outletsPost(
      jsonRequest(
        "http://localhost/api/v1/outlets",
        "POST",
        {
          businessEntityId: entA.id,
          name: "Alpha Highway Station",
          label: "Alpha",
          omcBrand: "IOCL",
          address: "NH-48 Sector 10 Gurugram",
          city: "Gurugram",
          state: "Haryana",
          pincode: "122001",
          fuels: ["petrol", "diesel"],
        },
        cookieA,
      ),
    );
    expect(outletARes.status).toBe(201);
    const outletA = (await outletARes.json()).data;

    const outletBRes = await outletsPost(
      jsonRequest(
        "http://localhost/api/v1/outlets",
        "POST",
        {
          businessEntityId: entB.id,
          name: "Beta City Station",
          label: "Beta",
          omcBrand: "BPCL",
          address: "Baner Road Pune",
          city: "Pune",
          state: "Maharashtra",
          pincode: "411045",
          fuels: ["petrol", "cng"],
        },
        cookieB,
      ),
    );
    expect(outletBRes.status).toBe(201);
    const outletB = (await outletBRes.json()).data;

    // Tenant A listing returns ONLY Tenant A's entities & outlets
    const listEntA = await (await entitiesGet(jsonRequest("http://localhost/api/v1/entities", "GET", undefined, cookieA))).json();
    expect(listEntA.data).toHaveLength(1);
    expect(listEntA.data[0].id).toBe(entA.id);

    const listOutA = await (await outletsGet(jsonRequest("http://localhost/api/v1/outlets", "GET", undefined, cookieA))).json();
    expect(listOutA.data).toHaveLength(1);
    expect(listOutA.data[0].id).toBe(outletA.id);

    // Tenant A cannot fetch or mutate Tenant B's outlet
    const crossGet = await outletGet(
      jsonRequest(`http://localhost/api/v1/outlets/${outletB.id}`, "GET", undefined, cookieA),
      { params: Promise.resolve({ outletId: outletB.id }) },
    );
    expect(crossGet.status).toBe(404);

    const crossPatch = await outletPatch(
      jsonRequest(
        `http://localhost/api/v1/outlets/${outletB.id}`,
        "PATCH",
        { isOpen: false, name: "Hacked Name" },
        cookieA,
      ),
      { params: Promise.resolve({ outletId: outletB.id }) },
    );
    expect(crossPatch.status).toBe(404);
    expect(mem.outlets.find((o) => o.id === outletB.id)?.name).toBe("Beta City Station");

    // Tenant A cannot create an outlet attached to Tenant B's businessEntityId
    const crossEntityOutlet = await outletsPost(
      jsonRequest(
        "http://localhost/api/v1/outlets",
        "POST",
        {
          businessEntityId: entB.id,
          name: "Sneaky Outlet",
          label: "Sneaky",
          omcBrand: "HPCL",
          address: "MG Road Pune",
          city: "Pune",
          state: "Maharashtra",
          pincode: "411001",
          fuels: ["petrol"],
        },
        cookieA,
      ),
    );
    expect(crossEntityOutlet.status).toBe(404);
  });

  it("enforces 401/403 on /api/v1/admin/* and grants access to VORLDX_ADMIN and COMPLIANCE_REVIEWER", async () => {
    // Unauthenticated -> 401
    expect(
      (await adminOrgsGet(jsonRequest("http://localhost/api/v1/admin/organizations", "GET"))).status,
    ).toBe(401);
    expect(
      (await adminOutletsGet(jsonRequest("http://localhost/api/v1/admin/outlets", "GET"))).status,
    ).toBe(401);

    // Normal Owner USER -> 403
    const ownerRes = await registerPost(
      jsonRequest("http://localhost/api/v1/auth/register", "POST", {
        name: "Regular Owner",
        email: "regular@example.in",
        mobile: "9811011112",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    const ownerCookie = extractSessionCookie(ownerRes);
    expect(
      (await adminOrgsGet(jsonRequest("http://localhost/api/v1/admin/organizations", "GET", undefined, ownerCookie))).status,
    ).toBe(403);
    expect(
      (await adminOutletsGet(jsonRequest("http://localhost/api/v1/admin/outlets", "GET", undefined, ownerCookie))).status,
    ).toBe(403);

    // Promote user to COMPLIANCE_REVIEWER -> 200
    mem.users[0]!.systemRole = "COMPLIANCE_REVIEWER";
    const reviewerLogin = await loginPost(
      jsonRequest("http://localhost/api/v1/auth/login", "POST", {
        identity: "regular@example.in",
        password: "Password@123",
      }),
    );
    const reviewerCookie = extractSessionCookie(reviewerLogin);
    const dirRes = await adminOrgsGet(
      jsonRequest("http://localhost/api/v1/admin/organizations?q=Regular", "GET", undefined, reviewerCookie),
    );
    expect(dirRes.status).toBe(200);
    const dirBody = await dirRes.json();
    expect(dirBody.data.total).toBe(1);

    // VORLDX_ADMIN -> 200 on outlets directory too
    mem.users[0]!.systemRole = "VORLDX_ADMIN";
    const outletsDir = await adminOutletsGet(
      jsonRequest("http://localhost/api/v1/admin/outlets", "GET", undefined, reviewerCookie),
    );
    expect(outletsDir.status).toBe(200);
  });

  it("activates invited staff via invite token, blocks replay, restricts attendant writes, and revokes sessions on logout", async () => {
    const ownerRes = await registerPost(
      jsonRequest("http://localhost/api/v1/auth/register", "POST", {
        name: "Owner",
        email: "owner@example.in",
        mobile: "9811011113",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    const ownerCookie = extractSessionCookie(ownerRes);
    const ownerUser = mem.users[0]!;
    const org = mem.orgs[0]!;

    const entRes = await entitiesPost(
      jsonRequest(
        "http://localhost/api/v1/entities",
        "POST",
        { legalName: "Station Corp", entityType: "proprietorship", pan: "AABCA9999Z" },
        ownerCookie,
      ),
    );
    const ent = (await entRes.json()).data;

    const outRes = await outletsPost(
      jsonRequest(
        "http://localhost/api/v1/outlets",
        "POST",
        {
          businessEntityId: ent.id,
          name: "Station One",
          label: "One",
          omcBrand: "HPCL",
          address: "Main Road Jaipur",
          city: "Jaipur",
          state: "Rajasthan",
          pincode: "302001",
          fuels: ["petrol"],
        },
        ownerCookie,
      ),
    );
    const outlet = (await outRes.json()).data;

    const rawInviteToken = "invite-secret-token-for-vikram-001";
    mem.invites.push({
      id: crypto.randomUUID(),
      organizationId: org.id,
      outletId: outlet.id,
      name: "Vikram J.",
      mobile: "+919822044556",
      role: "Fuel attendant",
      tokenHash: hashToken(rawInviteToken),
      invitedByUserId: ownerUser.id,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      acceptedAt: null,
      createdAt: new Date(),
    });

    const previewRes = await invitePreviewGet(
      jsonRequest(`http://localhost/api/v1/auth/invite/accept?token=${rawInviteToken}`, "GET"),
    );
    expect(previewRes.status).toBe(200);
    expect((await previewRes.json()).data.hasExistingAccount).toBe(false);

    const acceptRes = await inviteAcceptPost(
      jsonRequest("http://localhost/api/v1/auth/invite/accept", "POST", {
        token: rawInviteToken,
        password: "StaffPass@2026",
      }),
    );
    expect(acceptRes.status).toBe(200);
    const staffCookie = extractSessionCookie(acceptRes);

    // Replay of used invite token is rejected
    const replayRes = await inviteAcceptPost(
      jsonRequest("http://localhost/api/v1/auth/invite/accept", "POST", {
        token: rawInviteToken,
        password: "StaffPass@2026",
      }),
    );
    expect(replayRes.status).toBe(409);

    // Fuel attendant can read their assigned outlet, but cannot PATCH it (403)
    const getOwn = await outletGet(
      jsonRequest(`http://localhost/api/v1/outlets/${outlet.id}`, "GET", undefined, staffCookie),
      { params: Promise.resolve({ outletId: outlet.id }) },
    );
    expect(getOwn.status).toBe(200);

    const patchForbidden = await outletPatch(
      jsonRequest(
        `http://localhost/api/v1/outlets/${outlet.id}`,
        "PATCH",
        { isOpen: false },
        staffCookie,
      ),
      { params: Promise.resolve({ outletId: outlet.id }) },
    );
    expect(patchForbidden.status).toBe(403);

    // Logout revokes session so old cookie returns 401
    const meBefore = await meGet(
      jsonRequest("http://localhost/api/v1/auth/me", "GET", undefined, staffCookie),
    );
    expect(meBefore.status).toBe(200);

    const logoutRes = await logoutPost(
      jsonRequest("http://localhost/api/v1/auth/logout", "POST", undefined, staffCookie),
    );
    expect(logoutRes.status).toBe(200);

    const meAfter = await meGet(
      jsonRequest("http://localhost/api/v1/auth/me", "GET", undefined, staffCookie),
    );
    expect(meAfter.status).toBe(401);
  });

  it("never lets an invite link take over an existing account on the invited mobile", async () => {
    await registerPost(
      jsonRequest("http://localhost/api/v1/auth/register", "POST", {
        name: "Victim Owner",
        email: "victim@example.in",
        mobile: "9811011114",
        password: "VictimPass@2026",
        termsAccepted: true,
      }),
    );
    const victim = mem.users[0]!;
    const victimHash = victim.passwordHash;

    await registerPost(
      jsonRequest("http://localhost/api/v1/auth/register", "POST", {
        name: "Attacker Owner",
        email: "attacker@example.in",
        mobile: "9822022225",
        password: "Password@123",
        termsAccepted: true,
      }),
    );
    const attackerOrg = mem.orgs[1]!;

    // The inviter holds the raw link, so the attacker can open an invite aimed at the victim's mobile.
    const rawToken = "invite-secret-token-for-takeover-001";
    mem.invites.push({
      id: crypto.randomUUID(),
      organizationId: attackerOrg.id,
      outletId: null,
      name: "Victim Owner",
      mobile: victim.mobile,
      role: "HR",
      tokenHash: hashToken(rawToken),
      invitedByUserId: attackerOrg.ownerUserId,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      acceptedAt: null,
      createdAt: new Date(),
    });

    const previewRes = await invitePreviewGet(
      jsonRequest(`http://localhost/api/v1/auth/invite/accept?token=${rawToken}`, "GET"),
    );
    expect((await previewRes.json()).data.hasExistingAccount).toBe(true);

    const takeoverRes = await inviteAcceptPost(
      jsonRequest("http://localhost/api/v1/auth/invite/accept", "POST", {
        token: rawToken,
        password: "AttackerChosen@1",
      }),
    );
    expect(takeoverRes.status).toBe(401);
    expect(takeoverRes.headers.get("set-cookie")).toBeNull();
    expect(victim.passwordHash).toBe(victimHash);
    expect(mem.invites[0]!.acceptedAt).toBeNull();
    expect(mem.memberships.some((m) => m.userId === victim.id && m.organizationId === attackerOrg.id)).toBe(false);

    const attackerLogin = await loginPost(
      jsonRequest("http://localhost/api/v1/auth/login", "POST", {
        identity: victim.mobile,
        password: "AttackerChosen@1",
      }),
    );
    expect(attackerLogin.status).toBe(401);

    // The genuine account holder can still join with their own password, which stays unchanged.
    const ownerAcceptRes = await inviteAcceptPost(
      jsonRequest("http://localhost/api/v1/auth/invite/accept", "POST", {
        token: rawToken,
        password: "VictimPass@2026",
      }),
    );
    expect(ownerAcceptRes.status).toBe(200);
    expect(victim.passwordHash).toBe(victimHash);
    expect(mem.users).toHaveLength(2);
    expect(mem.memberships.some((m) => m.userId === victim.id && m.organizationId === attackerOrg.id)).toBe(true);
  });
});
