import crypto from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetServerEnvCache } from "@/server/config/env";
import { hashPassword } from "@/server/lib/crypto";

const PASSWORD = "Password@123";

const mem = {
  owner: null as null | {
    id: string;
    name: string;
    email: string;
    mobile: string;
    passwordHash: string;
    systemRole: "USER";
    emailVerifiedAt: null;
    mobileVerifiedAt: null;
    status: "active";
    createdAt: Date;
    updatedAt: Date;
  },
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

vi.mock("@/server/audit/audit.service", () => ({
  recordAudit: async () => undefined,
}));

vi.mock("@/server/auth/auth.repository", () => ({
  findUserByEmail: async (email: string) => (mem.owner?.email === email ? mem.owner : null),
  findUserByMobile: async (mobile: string) => (mem.owner?.mobile === mobile ? mem.owner : null),
  insertSession: async () => undefined,
  loadUserTenantContext: async () => ({ organization: null, memberships: [] }),
}));

import { POST as loginPost } from "@/app/api/v1/auth/login/route";

function loginRequest(identity: string, password: string, forwardedFor: string): Request {
  return new Request("http://localhost/api/v1/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": forwardedFor },
    body: JSON.stringify({ identity, password }),
  });
}

async function errorBody(res: Response): Promise<{ code: string; message: string }> {
  return (await res.json()).error;
}

beforeAll(async () => {
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
  process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
  resetServerEnvCache();

  const now = new Date();
  mem.owner = {
    id: crypto.randomUUID(),
    name: "Arjun Mehta",
    email: "owner@example.in",
    mobile: "+919811011223",
    passwordHash: await hashPassword(PASSWORD),
    systemRole: "USER",
    emailVerifiedAt: null,
    mobileVerifiedAt: null,
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
});

beforeEach(() => {
  mem.redis.clear();
});

describe("Password sign-in rate limits", () => {
  it("blocks an identity after 5 attempts, in any format, before checking the password", async () => {
    const mobileFormats = ["9811011223", "+91 98110 11223", "919811011223", "98110-11223", "+919811011223"];
    for (const [i, identity] of mobileFormats.entries()) {
      const res = await loginPost(loginRequest(identity, "WrongPass@1", `198.51.100.${i + 1}`));
      expect(res.status).toBe(401);
    }

    const blocked = await loginPost(loginRequest("9811011223", PASSWORD, "198.51.100.99"));
    expect(blocked.status).toBe(429);
    expect((await errorBody(blocked)).code).toBe("RATE_LIMITED");
    expect(blocked.headers.get("set-cookie")).toBeNull();
  });

  it("gives the same 429 whether or not the account exists", async () => {
    const exhaust = async (identity: string) => {
      for (let i = 1; i <= 5; i += 1) {
        await loginPost(loginRequest(identity, "WrongPass@1", `198.51.100.${i}`));
      }
      return loginPost(loginRequest(identity, "WrongPass@1", "198.51.100.6"));
    };

    const known = await exhaust("Owner@Example.in");
    const unknown = await exhaust("ghost@example.in");

    expect(known.status).toBe(429);
    expect(unknown.status).toBe(429);
    expect(await errorBody(unknown)).toEqual(await errorBody(known));
  });

  it("blocks a client IP after 15 failed attempts across different identities", async () => {
    const ip = "203.0.113.7";
    const ok = await loginPost(loginRequest("owner@example.in", PASSWORD, ip));
    expect(ok.status).toBe(200);

    for (let i = 1; i <= 15; i += 1) {
      const res = await loginPost(loginRequest(`user${i}@example.in`, "WrongPass@1", ip));
      expect(res.status).toBe(401);
    }

    const blocked = await loginPost(loginRequest("owner@example.in", PASSWORD, ip));
    expect(blocked.status).toBe(429);
  });

  it("does not let successful sign-ins use up the limits for staff sharing one network", async () => {
    const ip = "203.0.113.9";
    for (let i = 1; i <= 20; i += 1) {
      const res = await loginPost(loginRequest("owner@example.in", PASSWORD, ip));
      expect(res.status).toBe(200);
    }

    for (let i = 1; i <= 4; i += 1) {
      await loginPost(loginRequest("owner@example.in", "WrongPass@1", ip));
    }
    const afterFailures = await loginPost(loginRequest("owner@example.in", PASSWORD, ip));
    expect(afterFailures.status).toBe(200);
  });

  it("limits by the proxy-added address and ignores a spoofed leftmost X-Forwarded-For", async () => {
    for (let i = 1; i <= 15; i += 1) {
      const res = await loginPost(
        loginRequest(`user${i}@example.in`, "WrongPass@1", `10.9.8.${i}, 203.0.113.8`),
      );
      expect(res.status).toBe(401);
    }

    const blocked = await loginPost(
      loginRequest("user16@example.in", "WrongPass@1", "10.9.8.16, 203.0.113.8"),
    );
    expect(blocked.status).toBe(429);
  });
});
