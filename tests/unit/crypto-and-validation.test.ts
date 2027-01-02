import { beforeAll, describe, expect, it } from "vitest";
import { resetServerEnvCache } from "@/server/config/env";
import { createEntitySchema } from "@/server/entities/entity.validation";
import { createOutletSchema } from "@/server/outlets/outlet.validation";
import { otpRequestSchema, otpVerifySchema, registerSchema } from "@/server/auth/auth.validation";
import { signSessionJwt, verifySessionJwt } from "@/server/auth/jwt";
import {
  decryptPan,
  encryptPan,
  generateInviteToken,
  hashPan,
  hashPassword,
  hashToken,
  maskMobile,
  maskPan,
  normalizeIndianMobile,
  verifyPassword,
} from "@/server/lib/crypto";

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
  process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
  resetServerEnvCache();
});

describe("crypto utilities", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("StrongPass@2026");
    expect(hash).not.toBe("StrongPass@2026");
    expect(await verifyPassword("StrongPass@2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPass@2026", hash)).toBe(false);
  });

  it("encrypts, masks, hashes, and decrypts PAN safely", () => {
    const pan = "aabca1234f";
    const encrypted = encryptPan(pan);
    expect(encrypted).not.toContain("AABCA");
    expect(decryptPan(encrypted)).toBe("AABCA1234F");
    expect(maskPan(pan)).toBe("AABCA****F");
    expect(hashPan(pan)).toBe(hashPan("AABCA1234F"));
  });

  it("detects tampered encrypted PAN ciphertext", () => {
    const encrypted = encryptPan("AABCA1234F");
    const [iv, tag, data] = encrypted.split(":");
    const tampered = `${iv}:${tag}:${data!.slice(0, -2)}AA`;
    expect(() => decryptPan(tampered)).toThrow();
  });

  it("normalizes Indian mobile numbers and rejects invalid prefixes", () => {
    expect(normalizeIndianMobile("9811011223")).toBe("+919811011223");
    expect(normalizeIndianMobile("+91 98110-11223")).toBe("+919811011223");
    expect(maskMobile("+919811011223")).toBe("+91 98XXXX1223");
    expect(() => normalizeIndianMobile("5811011223")).toThrow();
    expect(() => normalizeIndianMobile("12345")).toThrow();
  });

  it("generates distinct invite tokens with deterministic SHA-256 hashes", () => {
    const a = generateInviteToken();
    const b = generateInviteToken();
    expect(a.rawToken).not.toBe(b.rawToken);
    expect(hashToken(a.rawToken)).toBe(a.tokenHash);
  });
});

describe("JWT session tokens", () => {
  it("signs and verifies valid JWTs and rejects tampered tokens", async () => {
    const token = await signSessionJwt({
      sub: "user-123",
      jti: "jti-456",
      sysRole: "USER",
    });
    const verified = await verifySessionJwt(token);
    expect(verified).toEqual({
      sub: "user-123",
      jti: "jti-456",
      sysRole: "USER",
    });

    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.tampered`;
    expect(await verifySessionJwt(tampered)).toBeNull();
  });
});

describe("Zod validation schemas", () => {
  it("validates owner registration input", () => {
    const valid = registerSchema.safeParse({
      name: "Arjun R.",
      email: "ARJUN@Example.in",
      mobile: "9811011223",
      password: "Password@123",
      termsAccepted: true,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("arjun@example.in");
    }

    const badTerms = registerSchema.safeParse({
      name: "Arjun R.",
      email: "arjun@example.in",
      mobile: "9811011223",
      password: "Password@123",
      termsAccepted: false,
    });
    expect(badTerms.success).toBe(false);
  });

  it("validates Indian PAN and GSTIN on business entities", () => {
    expect(
      createEntitySchema.safeParse({
        legalName: "Arjun Fuels Pvt Ltd",
        entityType: "pvt_ltd",
        pan: "aabca1234f",
        gstin: "06AABCA1234F1Z5",
      }).success,
    ).toBe(true);

    expect(
      createEntitySchema.safeParse({
        legalName: "Arjun Fuels Pvt Ltd",
        entityType: "pvt_ltd",
        pan: "INVALID",
      }).success,
    ).toBe(false);
  });

  it("validates Indian pincode and coordinates on outlets", () => {
    expect(
      createOutletSchema.safeParse({
        businessEntityId: "11111111-1111-4111-8111-111111111111",
        name: "Highway Outlet · NH-48",
        label: "Highway",
        omcBrand: "IOCL",
        address: "NH-48 Sector 37 Gurugram",
        city: "Gurugram",
        state: "Haryana",
        pincode: "122001",
        latitude: 28.4421,
        longitude: 77.0185,
        fuels: ["petrol", "diesel"],
      }).success,
    ).toBe(true);

    expect(
      createOutletSchema.safeParse({
        businessEntityId: "11111111-1111-4111-8111-111111111111",
        name: "Highway Outlet",
        label: "Highway",
        omcBrand: "IOCL",
        address: "NH-48 Sector 37",
        city: "Gurugram",
        state: "Haryana",
        pincode: "012345",
        fuels: ["petrol"],
      }).success,
    ).toBe(false);
  });

  it("enforces email-only OTP request and verify schemas", () => {
    expect(
      otpRequestSchema.safeParse({ email: "owner@example.in", purpose: "login" }).success,
    ).toBe(true);
    expect(
      otpRequestSchema.safeParse({ email: "+919811011223", purpose: "login" }).success,
    ).toBe(false);
    expect(
      otpVerifySchema.safeParse({
        email: "9811011223",
        purpose: "password_reset",
        code: "123456",
        newPassword: "Password@123",
      }).success,
    ).toBe(false);
    expect(
      otpVerifySchema.safeParse({
        email: "owner@example.in",
        purpose: "password_reset",
        code: "123456",
        newPassword: "Password@123",
      }).success,
    ).toBe(true);
  });
});
