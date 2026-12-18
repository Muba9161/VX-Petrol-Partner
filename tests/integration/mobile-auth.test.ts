import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetServerEnvCache } from "@/server/config/env";
import { hashPassword } from "@/server/lib/crypto";

const PASSWORD = "Password@123";

interface UserRow {
  id: string;
  name: string;
  email: string;
  mobile: string;
  passwordHash: string;
  systemRole: "USER";
  emailVerifiedAt: null;
  mobileVerifiedAt: null;
  status: "active" | "suspended";
  createdAt: Date;
  updatedAt: Date;
}

interface SessionRow {
  userId: string;
  tokenJti: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

interface DeviceRow {
  id: string;
  userId: string;
  tokenHash: string;
  name: string;
  platform: string;
  lastUsedAt: Date | null;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

const mem = {
  users: [] as UserRow[],
  sessions: [] as SessionRow[],
  devices: [] as DeviceRow[],
  redis: new Map<string, string>(),
};

const isActive = (d: DeviceRow) => !d.revokedAt && d.expiresAt.getTime() > Date.now();
const publicDevice = ({ tokenHash: _tokenHash, ...rest }: DeviceRow) => rest;

vi.mock("@/server/redis/client", () => ({
  getRedis: () => ({
    async get(key: string) {
      return mem.redis.get(key) ?? null;
    },
    async set(key: string, val: string) {
      mem.redis.set(key, val);
      return "OK";
    },
    async incr(key: string) {
      const next = Number(mem.redis.get(key) ?? 0) + 1;
      mem.redis.set(key, String(next));
      return next;
    },
    async decr(key: string) {
      const next = Number(mem.redis.get(key) ?? 0) - 1;
      mem.redis.set(key, String(next));
      return next;
    },
    async del(key: string) {
      return mem.redis.delete(key) ? 1 : 0;
    },
    async expire() {
      return 1;
    },
  }),
}));

vi.mock("@/server/audit/audit.service", () => ({ recordAudit: async () => undefined }));

vi.mock("@/server/auth/auth.repository", () => ({
  findUserByEmail: async (email: string) => mem.users.find((u) => u.email === email) ?? null,
  findUserByMobile: async (mobile: string) => mem.users.find((u) => u.mobile === mobile) ?? null,
  findUserById: async (id: string) => mem.users.find((u) => u.id === id) ?? null,
  insertSession: async (row: { userId: string; tokenJti: string; expiresAt: Date }) => {
    mem.sessions.push({ ...row, revokedAt: null });
  },
  findSessionByJti: async (jti: string) => mem.sessions.find((s) => s.tokenJti === jti) ?? null,
  revokeSessionByJti: async (jti: string) => {
    const session = mem.sessions.find((s) => s.tokenJti === jti);
    if (session) session.revokedAt = new Date();
    return session?.userId ?? null;
  },
  loadUserTenantContext: async () => ({ organization: null, memberships: [] }),
}));

vi.mock("@/server/auth/device.repository", () => ({
  countActiveDevices: async (userId: string) =>
    mem.devices.filter((d) => d.userId === userId && isActive(d)).length,
  insertDeviceToken: async (row: Omit<DeviceRow, "id" | "lastUsedAt" | "revokedAt" | "createdAt">) => {
    const device: DeviceRow = {
      ...row,
      id: crypto.randomUUID(),
      lastUsedAt: null,
      revokedAt: null,
      createdAt: new Date(),
    };
    mem.devices.push(device);
    return publicDevice(device);
  },
  findActiveDeviceByHash: async (hash: string) =>
    mem.devices.find((d) => d.tokenHash === hash && isActive(d)) ?? null,
  markDeviceUsed: async (id: string, expiresAt: Date) => {
    const device = mem.devices.find((d) => d.id === id);
    if (device) Object.assign(device, { lastUsedAt: new Date(), expiresAt });
  },
  listActiveDevices: async (userId: string) =>
    mem.devices.filter((d) => d.userId === userId && isActive(d)).map(publicDevice),
  revokeDevice: async (userId: string, deviceId: string) => {
    const device = mem.devices.find(
      (d) => d.id === deviceId && d.userId === userId && !d.revokedAt,
    );
    if (!device) return false;
    device.revokedAt = new Date();
    return true;
  },
  revokeAllUserDevices: async () => 0,
}));

import { POST as loginPost } from "@/app/api/v1/auth/login/route";
import { POST as logoutPost } from "@/app/api/v1/auth/logout/route";
import { GET as mePost } from "@/app/api/v1/auth/me/route";
import { GET as listDevicesGet, POST as registerDevicePost } from "@/app/api/v1/auth/devices/route";
import { POST as deviceLoginPost } from "@/app/api/v1/auth/devices/login/route";
import { DELETE as deleteDevice } from "@/app/api/v1/auth/devices/[deviceId]/route";
import { MAX_ACTIVE_DEVICES } from "@/server/auth/device.service";

function makeUser(email: string, mobile: string, passwordHash: string): UserRow {
  const now = new Date();
  return {
    id: crypto.randomUUID(),
    name: "Test User",
    email,
    mobile,
    passwordHash,
    systemRole: "USER",
    emailVerifiedAt: null,
    mobileVerifiedAt: null,
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
}

function jsonRequest(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Request {
  return new Request(`http://localhost${path}`, {
    method: init.method ?? "POST",
    headers: { "Content-Type": "application/json", ...init.headers },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

async function mobileLogin(email: string, ip = "198.51.100.10"): Promise<string> {
  const res = await loginPost(
    jsonRequest("/api/v1/auth/login", {
      body: { identity: email, password: PASSWORD },
      headers: { "x-client": "mobile", "x-forwarded-for": ip },
    }),
  );
  expect(res.status).toBe(200);
  return (await res.json()).data.sessionToken as string;
}

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

async function registerDevice(sessionToken: string, name = "Pixel 8"): Promise<string> {
  const res = await registerDevicePost(
    jsonRequest("/api/v1/auth/devices", {
      body: { name, platform: "android" },
      headers: bearer(sessionToken),
    }),
  );
  expect(res.status).toBe(201);
  return (await res.json()).data.deviceToken as string;
}

function deviceLogin(deviceToken: string, ip = "198.51.100.20"): Promise<Response> {
  return deviceLoginPost(
    jsonRequest("/api/v1/auth/devices/login", {
      body: { deviceToken },
      headers: { "x-client": "mobile", "x-forwarded-for": ip },
    }),
  );
}

beforeAll(async () => {
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
  process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
  resetServerEnvCache();
});

let ownerId: string;

beforeEach(async () => {
  mem.users.length = 0;
  mem.sessions.length = 0;
  mem.devices.length = 0;
  mem.redis.clear();
  const passwordHash = await hashPassword(PASSWORD);
  const owner = makeUser("owner@example.in", "+919811011223", passwordHash);
  mem.users.push(owner, makeUser("other@example.in", "+919811011224", passwordHash));
  ownerId = owner.id;
});

describe("Bearer sessions for the mobile app", () => {
  it("returns the token in the body, not a cookie, for X-Client: mobile", async () => {
    const res = await loginPost(
      jsonRequest("/api/v1/auth/login", {
        body: { identity: "owner@example.in", password: PASSWORD },
        headers: { "x-client": "mobile" },
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toBeNull();
    const { data } = await res.json();
    expect(typeof data.sessionToken).toBe("string");
    expect(data.user.email).toBe("owner@example.in");
    expect(JSON.stringify(data)).not.toContain("passwordHash");
  });

  it("keeps the web behaviour: cookie set and no token in the body", async () => {
    const res = await loginPost(
      jsonRequest("/api/v1/auth/login", {
        body: { identity: "owner@example.in", password: PASSWORD },
      }),
    );
    expect(res.headers.get("set-cookie")).toContain("pp_session=");
    expect((await res.json()).data.sessionToken).toBeUndefined();
  });

  it("authorises /me with a Bearer token and rejects missing or bad ones", async () => {
    const token = await mobileLogin("owner@example.in");

    const good = await mePost(jsonRequest("/api/v1/auth/me", { method: "GET", headers: bearer(token) }));
    expect(good.status).toBe(200);
    expect((await good.json()).data.user.id).toBe(ownerId);

    for (const headers of [{}, bearer("not-a-token"), { authorization: "Basic abc" }]) {
      const res = await mePost(jsonRequest("/api/v1/auth/me", { method: "GET", headers }));
      expect(res.status).toBe(401);
    }
  });

  it("logs out a Bearer session so the token stops working", async () => {
    const token = await mobileLogin("owner@example.in");
    const out = await logoutPost(jsonRequest("/api/v1/auth/logout", { headers: bearer(token) }));
    expect(out.status).toBe(200);

    const after = await mePost(jsonRequest("/api/v1/auth/me", { method: "GET", headers: bearer(token) }));
    expect(after.status).toBe(401);
  });
});

describe("Device tokens for fingerprint sign-in", () => {
  it("requires a session to register a device", async () => {
    const res = await registerDevicePost(
      jsonRequest("/api/v1/auth/devices", { body: { name: "Pixel 8", platform: "android" } }),
    );
    expect(res.status).toBe(401);
  });

  it("validates the device name and platform", async () => {
    const token = await mobileLogin("owner@example.in");
    for (const body of [{ name: "", platform: "android" }, { name: "Phone", platform: "windows" }]) {
      const res = await registerDevicePost(
        jsonRequest("/api/v1/auth/devices", { body, headers: bearer(token) }),
      );
      expect(res.status).toBe(400);
    }
  });

  it("stores only a hash and signs in with the raw token", async () => {
    const session = await mobileLogin("owner@example.in");
    const deviceToken = await registerDevice(session);

    expect(mem.devices).toHaveLength(1);
    expect(mem.devices[0]!.tokenHash).not.toBe(deviceToken);
    expect(mem.devices[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/);

    const res = await deviceLogin(deviceToken);
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toBeNull();
    const { data } = await res.json();
    expect(data.user.id).toBe(ownerId);

    const me = await mePost(
      jsonRequest("/api/v1/auth/me", { method: "GET", headers: bearer(data.sessionToken) }),
    );
    expect(me.status).toBe(200);
    expect(mem.devices[0]!.lastUsedAt).not.toBeNull();
  });

  it("never reveals the token hash or raw token when listing devices", async () => {
    const session = await mobileLogin("owner@example.in");
    const deviceToken = await registerDevice(session);

    const res = await listDevicesGet(
      jsonRequest("/api/v1/auth/devices", { method: "GET", headers: bearer(session) }),
    );
    const text = JSON.stringify((await res.json()).data);
    expect(text).toContain("Pixel 8");
    expect(text).not.toContain(deviceToken);
    expect(text).not.toContain(mem.devices[0]!.tokenHash);
  });

  it("rejects unknown, revoked, expired and suspended-user device tokens identically", async () => {
    const session = await mobileLogin("owner@example.in");
    const deviceToken = await registerDevice(session);

    const unknown = await deviceLogin(crypto.randomBytes(32).toString("base64url"), "198.51.100.31");
    expect(unknown.status).toBe(401);
    const expectedBody = await unknown.json();

    mem.devices[0]!.expiresAt = new Date(Date.now() - 1000);
    const expired = await deviceLogin(deviceToken, "198.51.100.32");
    expect(expired.status).toBe(401);
    expect(await expired.json()).toEqual(expectedBody);

    mem.devices[0]!.expiresAt = new Date(Date.now() + 60_000);
    mem.users[0]!.status = "suspended";
    const suspended = await deviceLogin(deviceToken, "198.51.100.33");
    expect(suspended.status).toBe(401);
    expect(await suspended.json()).toEqual(expectedBody);

    mem.users[0]!.status = "active";
    mem.devices[0]!.revokedAt = new Date();
    const revoked = await deviceLogin(deviceToken, "198.51.100.34");
    expect(revoked.status).toBe(401);
    expect(await revoked.json()).toEqual(expectedBody);
  });

  it("revokes a device so its token stops working", async () => {
    const session = await mobileLogin("owner@example.in");
    const deviceToken = await registerDevice(session);

    const res = await deleteDevice(
      jsonRequest("/api/v1/auth/devices/x", { method: "DELETE", headers: bearer(session) }),
      { params: Promise.resolve({ deviceId: mem.devices[0]!.id }) },
    );
    expect(res.status).toBe(200);
    expect((await deviceLogin(deviceToken)).status).toBe(401);
  });

  it("does not let one user list or revoke another user's device", async () => {
    const ownerSession = await mobileLogin("owner@example.in");
    const deviceToken = await registerDevice(ownerSession);
    const otherSession = await mobileLogin("other@example.in", "198.51.100.11");

    const list = await listDevicesGet(
      jsonRequest("/api/v1/auth/devices", { method: "GET", headers: bearer(otherSession) }),
    );
    expect((await list.json()).data).toEqual([]);

    const del = await deleteDevice(
      jsonRequest("/api/v1/auth/devices/x", { method: "DELETE", headers: bearer(otherSession) }),
      { params: Promise.resolve({ deviceId: mem.devices[0]!.id }) },
    );
    expect(del.status).toBe(404);
    expect((await deviceLogin(deviceToken)).status).toBe(200);
  });

  it("rejects a malformed device id", async () => {
    const session = await mobileLogin("owner@example.in");
    const res = await deleteDevice(
      jsonRequest("/api/v1/auth/devices/x", { method: "DELETE", headers: bearer(session) }),
      { params: Promise.resolve({ deviceId: "not-a-uuid" }) },
    );
    expect(res.status).toBe(400);
  });

  it("limits each account to the maximum number of active devices", async () => {
    const session = await mobileLogin("owner@example.in");
    for (let i = 0; i < MAX_ACTIVE_DEVICES; i += 1) {
      await registerDevice(session, `Phone ${i + 1}`);
    }
    const res = await registerDevicePost(
      jsonRequest("/api/v1/auth/devices", {
        body: { name: "One too many", platform: "ios" },
        headers: bearer(session),
      }),
    );
    expect(res.status).toBe(409);
  });

  it("rate-limits repeated attempts with the same device token", async () => {
    const guess = crypto.randomBytes(32).toString("base64url");
    let last = 0;
    for (let i = 0; i < 11; i += 1) {
      last = (await deviceLogin(guess, `198.51.100.${40 + i}`)).status;
    }
    expect(last).toBe(429);
  });
});
