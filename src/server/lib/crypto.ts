import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { getServerEnv } from "@/server/config/env";

const BCRYPT_COST = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

function getPanKey(): Buffer {
  const env = getServerEnv();
  const material = env.DATA_ENCRYPTION_KEY ?? env.JWT_SECRET;
  return Buffer.from(
    crypto.hkdfSync(
      "sha256",
      Buffer.from(material, "utf8"),
      Buffer.from("vx-petrol-partner-pan-v1", "utf8"),
      Buffer.from("aes-256-gcm", "utf8"),
      32,
    ),
  );
}

export function encryptPan(pan: string): string {
  const normalized = pan.trim().toUpperCase();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getPanKey(), iv);
  const encrypted = Buffer.concat([cipher.update(normalized, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptPan(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted PAN payload");
  }
  const [ivB64, tagB64, dataB64] = parts as [string, string, string];
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getPanKey(),
    Buffer.from(ivB64, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return plain.toString("utf8");
}

export function maskPan(pan: string): string {
  const normalized = pan.trim().toUpperCase();
  if (normalized.length !== 10) return "**********";
  return `${normalized.slice(0, 5)}****${normalized.slice(9)}`;
}

export function hashPan(pan: string): string {
  const normalized = pan.trim().toUpperCase();
  return crypto
    .createHmac("sha256", getPanKey())
    .update(normalized)
    .digest("hex");
}

export function generateInviteToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("hex");
  return { rawToken, tokenHash: hashToken(rawToken) };
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

/** Normalizes 10-digit Indian mobile or +91-prefixed input into `+91XXXXXXXXXX`. */
export function normalizeIndianMobile(input: string): string {
  const digits = input.replace(/[\s-]/g, "");
  const match = /^(?:\+91|91)?([6-9]\d{9})$/.exec(digits);
  if (!match) {
    throw new Error("Invalid Indian mobile number");
  }
  return `+91${match[1]}`;
}

export function maskMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, "");
  const ten = digits.slice(-10);
  if (ten.length !== 10) return mobile;
  return `+91 ${ten.slice(0, 2)}XXXX${ten.slice(6)}`;
}
