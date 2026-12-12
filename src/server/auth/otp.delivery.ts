import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { getServerEnv } from "@/server/config/env";
import { ServiceUnavailableError } from "@/server/lib/http";
import type { OtpPurpose } from "@/server/redis/otp.store";

export interface OtpDispatchPayload {
  email: string;
  purpose: OtpPurpose;
  code: string;
  expiresInSeconds?: number;
}

export interface OtpDeliveryProvider {
  sendOtp(payload: OtpDispatchPayload): Promise<void>;
}

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

const PLACEHOLDER_VALUE_RE =
  /^(replace-with-|your-|placeholder|changeme|dummy|test[-_]|mock[-_])/i;
const PLACEHOLDER_HOST_RE = /^(smtp\.example\.com|example\.com|localhost\.localdomain)$/i;

export function isRealSmtpValue(value: string | undefined, isHost = false): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (PLACEHOLDER_VALUE_RE.test(trimmed)) return false;
  if (isHost && PLACEHOLDER_HOST_RE.test(trimmed)) return false;
  return true;
}

export function resolveSmtpConfigFromEnv(): SmtpConfig | null {
  let host: string | undefined;
  let port: number | undefined;
  let user: string | undefined;
  let pass: string | undefined;
  let from: string | undefined;

  try {
    const env = getServerEnv();
    host = env.SMTP_HOST;
    port = env.SMTP_PORT;
    user = env.SMTP_USER;
    pass = env.SMTP_PASS;
    from = env.EMAIL_FROM ?? env.SMTP_FROM;
  } catch {
    host = process.env.SMTP_HOST?.trim() || undefined;
    const rawPort = process.env.SMTP_PORT?.trim();
    port = rawPort && /^\d+$/.test(rawPort) ? Number(rawPort) : undefined;
    user = process.env.SMTP_USER?.trim() || undefined;
    pass = process.env.SMTP_PASS?.trim() || undefined;
    from = (process.env.EMAIL_FROM?.trim() || process.env.SMTP_FROM?.trim()) || undefined;
  }

  if (
    !isRealSmtpValue(host, true) ||
    !isRealSmtpValue(user) ||
    !isRealSmtpValue(pass) ||
    !isRealSmtpValue(from)
  ) {
    return null;
  }

  return {
    host,
    port: port ?? 587,
    user,
    pass,
    from,
  };
}

export function buildOtpEmailMessage(payload: OtpDispatchPayload): {
  subject: string;
  text: string;
} {
  const validMinutes = Math.max(1, Math.round((payload.expiresInSeconds ?? 300) / 60));
  const subject =
    payload.purpose === "password_reset"
      ? "Reset your Petrol Partner password"
      : "Your Petrol Partner sign-in code";
  const text = [
    `Your verification code is ${payload.code}.`,
    "",
    `This code is valid for ${validMinutes} ${validMinutes === 1 ? "minute" : "minutes"}.`,
    "",
    "Ignore this if you didn't ask for it.",
  ].join("\n");

  return { subject, text };
}

export function createSmtpOtpDeliveryProvider(config: SmtpConfig): OtpDeliveryProvider {
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  return {
    async sendOtp(payload) {
      const { subject, text } = buildOtpEmailMessage(payload);
      try {
        await transporter.sendMail({
          from: config.from,
          to: payload.email,
          subject,
          text,
        });
      } catch (err) {
        console.error(
          "[otp-smtp] delivery failed:",
          err instanceof Error ? err.message : "unknown error",
        );
        throw new ServiceUnavailableError(
          "OTP_DELIVERY_FAILED",
          "Could not send verification email right now. Please try again.",
        );
      }
    },
  };
}

const devConsoleProvider: OtpDeliveryProvider = {
  async sendOtp(payload) {
    if (process.env.NODE_ENV === "production") {
      throw new ServiceUnavailableError(
        "OTP_PROVIDER_UNCONFIGURED",
        "Email OTP delivery (SMTP) is not configured yet.",
      );
    }
    if (process.env.NODE_ENV === "development") {
      console.info(
        `[otp-dev] purpose=${payload.purpose} channel=email to=${payload.email} code=${payload.code}`,
      );
    }
  },
};

let activeProvider: OtpDeliveryProvider = devConsoleProvider;
let hasCustomProvider = false;
let registeredSmtpKey: string | null = null;

function smtpConfigKey(config: SmtpConfig): string {
  const passDigest = crypto.createHash("sha256").update(config.pass).digest("hex").slice(0, 8);
  return `${config.host}:${config.port}:${config.user}:${passDigest}:${config.from}`;
}

function syncProviderFromEnvIfNeeded(): OtpDeliveryProvider {
  if (hasCustomProvider) return activeProvider;

  const smtpConfig = resolveSmtpConfigFromEnv();
  if (!smtpConfig) {
    registeredSmtpKey = null;
    activeProvider = devConsoleProvider;
    return activeProvider;
  }

  const key = smtpConfigKey(smtpConfig);
  if (registeredSmtpKey !== key) {
    registeredSmtpKey = key;
    activeProvider = createSmtpOtpDeliveryProvider(smtpConfig);
  }
  return activeProvider;
}

export function setOtpDeliveryProvider(provider: OtpDeliveryProvider): void {
  activeProvider = provider;
  hasCustomProvider = provider !== devConsoleProvider;
  registeredSmtpKey = null;
}

export function configureOtpDeliveryFromEnv(): boolean {
  hasCustomProvider = false;
  registeredSmtpKey = null;
  const smtpConfig = resolveSmtpConfigFromEnv();
  if (smtpConfig) {
    registeredSmtpKey = smtpConfigKey(smtpConfig);
    activeProvider = createSmtpOtpDeliveryProvider(smtpConfig);
    return true;
  }
  activeProvider = devConsoleProvider;
  return false;
}

export function resetOtpDeliveryProvider(): void {
  hasCustomProvider = false;
  registeredSmtpKey = null;
  configureOtpDeliveryFromEnv();
}

export function isOtpDeliveryConfigured(): boolean {
  const provider = syncProviderFromEnvIfNeeded();
  return provider !== devConsoleProvider;
}

export async function dispatchOtpCode(payload: OtpDispatchPayload): Promise<void> {
  const provider = syncProviderFromEnvIfNeeded();
  await provider.sendOtp(payload);
}

// Auto-register SMTP provider on startup when valid non-placeholder env vars are present.
configureOtpDeliveryFromEnv();
