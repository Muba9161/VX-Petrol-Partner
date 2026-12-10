import crypto from "node:crypto";
import { EMAIL_RE } from "@/lib/format";
import { getServerEnv } from "@/server/config/env";
import { RateLimitError, ValidationError } from "@/server/lib/http";
import { getRedis } from "./client";
import { countFixedWindowHit } from "./rate-limit";

export type OtpPurpose = "login" | "password_reset";

export interface OtpChallengeRecord {
  codeHash: string;
  createdAt: number;
}

export interface OtpStoreDeps {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "EX", ttlSeconds: number): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  ttl(key: string): Promise<number>;
}

const OTP_TTL_SECONDS = 300; // 5 minutes
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_REQUESTS_PER_HOUR = 5;
const MAX_IP_REQUESTS_15M = 15;
const MAX_VERIFY_ATTEMPTS = 5;

function normalizeOtpEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_RE.test(normalized)) {
    throw new ValidationError("Enter a valid email address.", {
      email: "Enter a valid email address.",
    });
  }
  return normalized;
}

export function otpChallengeKey(purpose: OtpPurpose, email: string): string {
  return `otp:${purpose}:${email.trim().toLowerCase()}`;
}

function otpCooldownKey(purpose: OtpPurpose, email: string): string {
  return `otp:rl:cd:${purpose}:${email.trim().toLowerCase()}`;
}

function otpHourlyKey(purpose: OtpPurpose, email: string): string {
  return `otp:rl:hr:${purpose}:${email.trim().toLowerCase()}`;
}

function otpIpKey(ip: string): string {
  return `otp:rl:ip:${ip}`;
}

function otpAttemptsKey(purpose: OtpPurpose, email: string): string {
  return `otp:att:${purpose}:${email.trim().toLowerCase()}`;
}

export function hashOtpCode(purpose: OtpPurpose, email: string, code: string, pepper?: string): string {
  const secret = pepper ?? getServerEnv().OTP_PEPPER;
  return crypto
    .createHmac("sha256", secret)
    .update(`${purpose}:${email.trim().toLowerCase()}:${code}`)
    .digest("hex");
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100_000, 1_000_000));
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function createOtpChallenge(
  params: { purpose: OtpPurpose; email: string; ipAddress?: string | null },
  redis: OtpStoreDeps = getRedis(),
): Promise<{ code: string; expiresInSeconds: number }> {
  const purpose = params.purpose;
  const email = normalizeOtpEmail(params.email);
  const ipAddress = params.ipAddress;
  const cdKey = otpCooldownKey(purpose, email);
  const cdActive = await redis.get(cdKey);
  if (cdActive) {
    const remaining = await redis.ttl(cdKey);
    throw new RateLimitError(
      `Please wait ${Math.max(1, remaining)} seconds before requesting another code.`,
    );
  }

  const hrCount = await countFixedWindowHit(redis, otpHourlyKey(purpose, email), 3600);
  if (hrCount > MAX_REQUESTS_PER_HOUR) {
    throw new RateLimitError("Too many OTP requests for this email. Try again in an hour.");
  }

  if (ipAddress) {
    const ipCount = await countFixedWindowHit(redis, otpIpKey(ipAddress), 900);
    if (ipCount > MAX_IP_REQUESTS_15M) {
      throw new RateLimitError("Too many OTP requests from this network. Please try again later.");
    }
  }

  const code = generateOtpCode();
  const record: OtpChallengeRecord = {
    codeHash: hashOtpCode(purpose, email, code),
    createdAt: Date.now(),
  };

  await redis.set(otpChallengeKey(purpose, email), JSON.stringify(record), "EX", OTP_TTL_SECONDS);
  // Reset only after the new code replaces the old one, so each issued code gets its own budget.
  await redis.del(otpAttemptsKey(purpose, email));
  await redis.set(cdKey, "1", "EX", RESEND_COOLDOWN_SECONDS);

  return { code, expiresInSeconds: OTP_TTL_SECONDS };
}

export async function verifyOtpChallenge(
  params: { purpose: OtpPurpose; email: string; code: string },
  redis: OtpStoreDeps = getRedis(),
): Promise<boolean> {
  const email = normalizeOtpEmail(params.email);
  const key = otpChallengeKey(params.purpose, email);
  const raw = await redis.get(key);
  if (!raw) return false;

  let record: OtpChallengeRecord;
  try {
    record = JSON.parse(raw) as OtpChallengeRecord;
  } catch {
    await redis.del(key);
    return false;
  }

  // The attempt is counted before the code is compared, so parallel verifies cannot exceed the cap.
  const attempt = await countFixedWindowHit(
    redis,
    otpAttemptsKey(params.purpose, email),
    OTP_TTL_SECONDS,
  );
  if (attempt > MAX_VERIFY_ATTEMPTS) return false;

  const expectedHash = hashOtpCode(params.purpose, email, params.code);
  if (constantTimeHexEqual(record.codeHash, expectedHash)) {
    // Only the verify that actually deletes the challenge may use it, so a code works once.
    return (await redis.del(key)) === 1;
  }

  if (attempt === MAX_VERIFY_ATTEMPTS) await redis.del(key);
  return false;
}
