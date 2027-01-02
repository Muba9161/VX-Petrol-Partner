import { beforeAll, describe, expect, it } from "vitest";
import { resetServerEnvCache } from "@/server/config/env";
import { RateLimitError, ValidationError } from "@/server/lib/http";
import {
  createOtpChallenge,
  otpChallengeKey,
  verifyOtpChallenge,
  type OtpStoreDeps,
} from "@/server/redis/otp.store";

function createMemoryRedis(): OtpStoreDeps {
  const store = new Map<string, { value: string; expiresAt: number }>();

  const read = (key: string) => {
    const entry = store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      store.delete(key);
      return null;
    }
    return entry;
  };

  return {
    async get(key) {
      return read(key)?.value ?? null;
    },
    async set(key, value, _mode, ttlSeconds) {
      store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
      return "OK";
    },
    async del(...keys) {
      let deleted = 0;
      for (const k of keys) {
        if (store.delete(k)) deleted += 1;
      }
      return deleted;
    },
    async incr(key) {
      const current = read(key);
      const next = (current ? Number(current.value) : 0) + 1;
      store.set(key, {
        value: String(next),
        expiresAt: current ? current.expiresAt : Date.now() + 3600 * 1000,
      });
      return next;
    },
    async expire(key, seconds) {
      const current = read(key);
      if (!current) return 0;
      store.set(key, { value: current.value, expiresAt: Date.now() + seconds * 1000 });
      return 1;
    },
    async ttl(key) {
      const current = read(key);
      if (!current) return -2;
      return Math.max(1, Math.ceil((current.expiresAt - Date.now()) / 1000));
    },
  };
}

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
  process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
  resetServerEnvCache();
});

describe("Redis email-only OTP challenge store", () => {
  it("stores hashed OTP with 5m TTL and invalidates after single successful verification", async () => {
    const redis = createMemoryRedis();
    const { code, expiresInSeconds } = await createOtpChallenge(
      { purpose: "login", email: "Arjun@Example.in", ipAddress: "127.0.0.1" },
      redis,
    );

    expect(code).toMatch(/^\d{6}$/);
    expect(expiresInSeconds).toBe(300);

    const raw = await redis.get(otpChallengeKey("login", "arjun@example.in"));
    expect(raw).not.toBeNull();
    expect(raw).not.toContain(code);

    expect(
      await verifyOtpChallenge({ purpose: "login", email: "arjun@example.in", code }, redis),
    ).toBe(true);
    // Single-use: second verification fails
    expect(
      await verifyOtpChallenge({ purpose: "login", email: "arjun@example.in", code }, redis),
    ).toBe(false);
  });

  it("rejects non-email / mobile identifiers for OTP challenges", async () => {
    const redis = createMemoryRedis();
    await expect(
      createOtpChallenge({ purpose: "login", email: "+919811011223" }, redis),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      verifyOtpChallenge({ purpose: "login", email: "9811011223", code: "123456" }, redis),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("locks out challenge after 5 wrong verification attempts", async () => {
    const redis = createMemoryRedis();
    const { code } = await createOtpChallenge(
      { purpose: "password_reset", email: "arjun@example.in" },
      redis,
    );
    const wrongCode = code === "000000" ? "111111" : "000000";

    for (let i = 0; i < 5; i += 1) {
      expect(
        await verifyOtpChallenge(
          { purpose: "password_reset", email: "arjun@example.in", code: wrongCode },
          redis,
        ),
      ).toBe(false);
    }

    // Even the real code fails once 5 attempts burned the challenge
    expect(
      await verifyOtpChallenge(
        { purpose: "password_reset", email: "arjun@example.in", code },
        redis,
      ),
    ).toBe(false);
  });

  it("never compares more than 5 guesses when verifies run in parallel", async () => {
    const redis = createMemoryRedis();
    const email = "arjun@example.in";
    const { code } = await createOtpChallenge({ purpose: "password_reset", email }, redis);
    const wrongCode = code === "000000" ? "111111" : "000000";
    // The correct code is the 6th guess of one burst, so it must be refused by the cap.
    const burst = [...Array<string>(5).fill(wrongCode), code];

    const results = await Promise.all(
      burst.map((guess) =>
        verifyOtpChallenge({ purpose: "password_reset", email, code: guess }, redis),
      ),
    );

    expect(results).toEqual(burst.map(() => false));
    expect(await verifyOtpChallenge({ purpose: "password_reset", email, code }, redis)).toBe(false);
  });

  it("lets only one of several parallel verifies use a correct code", async () => {
    const redis = createMemoryRedis();
    const email = "arjun@example.in";
    const { code } = await createOtpChallenge({ purpose: "password_reset", email }, redis);

    const results = await Promise.all(
      [1, 2, 3].map(() => verifyOtpChallenge({ purpose: "password_reset", email, code }, redis)),
    );

    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("gives a re-issued code a fresh attempt budget", async () => {
    const redis = createMemoryRedis();
    const email = "arjun@example.in";
    const first = await createOtpChallenge({ purpose: "login", email }, redis);
    const wrongCode = first.code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i += 1) {
      await verifyOtpChallenge({ purpose: "login", email, code: wrongCode }, redis);
    }

    await redis.del("otp:rl:cd:login:arjun@example.in");
    const second = await createOtpChallenge({ purpose: "login", email }, redis);

    expect(await verifyOtpChallenge({ purpose: "login", email, code: second.code }, redis)).toBe(true);
  });

  it("enforces resend cooldown and hourly cap", async () => {
    const redis = createMemoryRedis();
    await createOtpChallenge({ purpose: "login", email: "arjun@example.in" }, redis);

    await expect(
      createOtpChallenge({ purpose: "login", email: "arjun@example.in" }, redis),
    ).rejects.toBeInstanceOf(RateLimitError);

    // Clear cooldown key to simulate 60s passing, then hit hourly cap of 5
    for (let i = 0; i < 4; i += 1) {
      await redis.del("otp:rl:cd:login:arjun@example.in");
      await createOtpChallenge({ purpose: "login", email: "arjun@example.in" }, redis);
    }
    await redis.del("otp:rl:cd:login:arjun@example.in");
    await expect(
      createOtpChallenge({ purpose: "login", email: "arjun@example.in" }, redis),
    ).rejects.toBeInstanceOf(RateLimitError);
  });
});
