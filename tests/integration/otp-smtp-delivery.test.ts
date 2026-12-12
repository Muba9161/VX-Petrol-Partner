import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetServerEnvCache } from "@/server/config/env";
import {
  isOtpDeliveryConfigured,
  resetOtpDeliveryProvider,
} from "@/server/auth/otp.delivery";

const smtpSpy = vi.hoisted(() => ({
  createTransportCalls: [] as Record<string, unknown>[],
  sendMailCalls: [] as Array<{
    from?: string;
    to?: string;
    subject?: string;
    text?: string;
  }>,
  shouldThrow: false,
}));

const dbSpy = vi.hoisted(() => ({
  findUserByEmailCalls: [] as string[],
  users: [
    {
      id: "11111111-1111-1111-1111-111111111111",
      name: "Arjun R.",
      email: "arjun@petrolpartner.in",
      mobile: "+919811011223",
      passwordHash: "hash",
      systemRole: "USER" as const,
      emailVerifiedAt: new Date(),
      mobileVerifiedAt: new Date(),
      status: "active" as const,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ],
  redis: new Map<string, string>(),
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport(config: Record<string, unknown>) {
      smtpSpy.createTransportCalls.push(config);
      return {
        async sendMail(mail: {
          from?: string;
          to?: string;
          subject?: string;
          text?: string;
        }) {
          if (smtpSpy.shouldThrow) {
            throw new Error("ECONNREFUSED smtp relay secret_password_never_exposed");
          }
          smtpSpy.sendMailCalls.push(mail);
          return { messageId: "msg_mock_001" };
        },
      };
    },
  },
}));

vi.mock("@/server/redis/client", () => ({
  getRedis: () => ({
    async get(key: string) {
      return dbSpy.redis.get(key) ?? null;
    },
    async set(key: string, val: string) {
      dbSpy.redis.set(key, val);
      return "OK";
    },
    async del(...keys: string[]) {
      let n = 0;
      for (const k of keys) if (dbSpy.redis.delete(k)) n += 1;
      return n;
    },
    async incr(key: string) {
      const next = Number(dbSpy.redis.get(key) ?? "0") + 1;
      dbSpy.redis.set(key, String(next));
      return next;
    },
    async expire() {
      return 1;
    },
    async ttl() {
      return 60;
    },
  }),
}));

vi.mock("@/server/auth/auth.repository", () => ({
  findUserByEmail: async (email: string) => {
    dbSpy.findUserByEmailCalls.push(email);
    return dbSpy.users.find((u) => u.email === email) ?? null;
  },
}));

import { POST as otpRequestPost } from "@/app/api/v1/auth/otp/request/route";

const ORIGINAL_ENV = { ...process.env };

function setEnv(overrides: Record<string, string | undefined>) {
  process.env = {
    ...ORIGINAL_ENV,
    DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/test",
    REDIS_URL: "redis://localhost:6379",
    JWT_SECRET: "test-jwt-secret-key-at-least-32-chars-long",
    OTP_PEPPER: "test-otp-pepper-at-least-16-chars",
    ...overrides,
  };
  resetServerEnvCache();
  resetOtpDeliveryProvider();
}

describe("SMTP OTP email delivery & production anti-enumeration", () => {
  beforeEach(() => {
    smtpSpy.createTransportCalls.length = 0;
    smtpSpy.sendMailCalls.length = 0;
    smtpSpy.shouldThrow = false;
    dbSpy.findUserByEmailCalls.length = 0;
    dbSpy.redis.clear();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    resetServerEnvCache();
    resetOtpDeliveryProvider();
    vi.restoreAllMocks();
  });

  it("sends compliant OTP email over SMTP in production when configured and never logs code", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    setEnv({
      NODE_ENV: "production",
      SMTP_HOST: "smtp.vorldx.in",
      SMTP_PORT: "465",
      SMTP_USER: "smtp-mailer",
      SMTP_PASS: "super-secret-smtp-pass",
      EMAIL_FROM: "Petrol Partner <no-reply@vorldx.in>",
    });

    expect(isOtpDeliveryConfigured()).toBe(true);

    const res = await otpRequestPost(
      new Request("http://localhost:3000/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "arjun@petrolpartner.in",
          purpose: "login",
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(smtpSpy.createTransportCalls[0]).toMatchObject({
      host: "smtp.vorldx.in",
      port: 465,
      secure: true,
      auth: { user: "smtp-mailer", pass: "super-secret-smtp-pass" },
    });
    expect(smtpSpy.sendMailCalls).toHaveLength(1);

    const sent = smtpSpy.sendMailCalls[0]!;
    expect(sent.from).toBe("Petrol Partner <no-reply@vorldx.in>");
    expect(sent.to).toBe("arjun@petrolpartner.in");
    expect(sent.subject).toBe("Your Petrol Partner sign-in code");
    expect(sent.text).toMatch(/\b\d{6}\b/);
    expect(sent.text).toContain("5 minutes");
    expect(sent.text).toContain("Ignore this if you didn't ask for it.");
    expect(infoSpy).not.toHaveBeenCalled();
  });

  it("supports SMTP_FROM fallback and rejects placeholder SMTP values", async () => {
    setEnv({
      NODE_ENV: "production",
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "587",
      SMTP_USER: "replace-with-smtp-username",
      SMTP_PASS: "replace-with-smtp-password",
      EMAIL_FROM: "Petrol Partner <no-reply@vorldx.in>",
    });
    expect(isOtpDeliveryConfigured()).toBe(false);

    setEnv({
      NODE_ENV: "production",
      SMTP_HOST: "smtp.resend.com",
      SMTP_PORT: "587",
      SMTP_USER: "resend",
      SMTP_PASS: "re_real_key_123",
      EMAIL_FROM: "",
      SMTP_FROM: "Petrol Partner <otp@vorldx.in>",
    });
    expect(isOtpDeliveryConfigured()).toBe(true);

    const res = await otpRequestPost(
      new Request("http://localhost:3000/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "arjun@petrolpartner.in",
          purpose: "password_reset",
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(smtpSpy.sendMailCalls[0]?.from).toBe("Petrol Partner <otp@vorldx.in>");
    expect(smtpSpy.sendMailCalls[0]?.subject).toBe("Reset your Petrol Partner password");
  });

  it("fails identically (503) before account lookup for both known and unknown emails in production without SMTP", async () => {
    setEnv({
      NODE_ENV: "production",
      SMTP_HOST: "smtp.example.com",
      SMTP_USER: "replace-with-smtp-username",
      SMTP_PASS: "replace-with-smtp-password",
      EMAIL_FROM: "",
    });
    expect(isOtpDeliveryConfigured()).toBe(false);

    const knownRes = await otpRequestPost(
      new Request("http://localhost:3000/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "arjun@petrolpartner.in", purpose: "login" }),
      }),
    );
    const unknownRes = await otpRequestPost(
      new Request("http://localhost:3000/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "nobody@unknown.in", purpose: "login" }),
      }),
    );

    expect(knownRes.status).toBe(503);
    expect(unknownRes.status).toBe(503);
    expect(await knownRes.json()).toEqual(await unknownRes.json());
    expect(dbSpy.findUserByEmailCalls).toHaveLength(0);
    expect(dbSpy.redis.size).toBe(0);
  });

  it("uses development console fallback cleanly when SMTP is unconfigured in non-production", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    setEnv({
      NODE_ENV: "development",
      SMTP_HOST: "",
      SMTP_USER: "",
      SMTP_PASS: "",
      EMAIL_FROM: "",
    });

    expect(isOtpDeliveryConfigured()).toBe(false);

    const res = await otpRequestPost(
      new Request("http://localhost:3000/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "arjun@petrolpartner.in", purpose: "login" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(smtpSpy.sendMailCalls).toHaveLength(0);
    expect(infoSpy).toHaveBeenCalledTimes(1);
    expect(String(infoSpy.mock.calls[0]?.[0])).toContain("[otp-dev]");
  });

  it("returns safe 503 without exposing SMTP credentials if transport fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    smtpSpy.shouldThrow = true;
    setEnv({
      NODE_ENV: "production",
      SMTP_HOST: "smtp.vorldx.in",
      SMTP_PORT: "587",
      SMTP_USER: "smtp-mailer",
      SMTP_PASS: "super-secret-smtp-pass",
      EMAIL_FROM: "Petrol Partner <no-reply@vorldx.in>",
    });

    const res = await otpRequestPost(
      new Request("http://localhost:3000/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "arjun@petrolpartner.in", purpose: "login" }),
      }),
    );
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error.code).toBe("OTP_DELIVERY_FAILED");
    expect(JSON.stringify(body)).not.toContain("secret_password");
  });
});
