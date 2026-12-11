import { findUserByEmail, findUserByMobile } from "@/server/auth/auth.repository";
import {
  emailSchema,
  indianMobileInputSchema,
  passwordSchema,
} from "@/server/auth/auth.validation";
import { normalizeIndianMobile } from "@/server/lib/crypto";
import { closeDbPool } from "./index";
import { upsertUser } from "./upsert-user";

// Production bootstrap: creates the first VorldX admin from environment variables, with no demo
// data. Usage: npx tsx --env-file=.env src/db/create-admin.ts

export const ADMIN_PASSWORD_MIN_LENGTH = 12;

const REQUIRED_ADMIN_ENV = [
  "VORLDX_ADMIN_EMAIL",
  "VORLDX_ADMIN_MOBILE",
  "VORLDX_ADMIN_PASSWORD",
] as const;

export interface AdminBootstrapConfig {
  email: string;
  mobile: string;
  password: string;
}

/** Reads and validates the admin's credentials. Errors name the variable at fault, never its value. */
export function readAdminBootstrapConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): AdminBootstrapConfig {
  const missing = REQUIRED_ADMIN_ENV.filter((key) => !env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(`Set ${missing.join(", ")} to create the VorldX admin.`);
  }

  const email = emailSchema.safeParse(env.VORLDX_ADMIN_EMAIL);
  if (!email.success) {
    throw new Error("VORLDX_ADMIN_EMAIL is not a valid email address.");
  }

  const mobile = indianMobileInputSchema.safeParse(env.VORLDX_ADMIN_MOBILE);
  if (!mobile.success) {
    throw new Error("VORLDX_ADMIN_MOBILE must be a 10-digit Indian mobile number.");
  }

  const password = env.VORLDX_ADMIN_PASSWORD!;
  if (password.length < ADMIN_PASSWORD_MIN_LENGTH) {
    throw new Error(
      `VORLDX_ADMIN_PASSWORD is too weak: use at least ${ADMIN_PASSWORD_MIN_LENGTH} characters.`,
    );
  }
  const passwordCheck = passwordSchema.safeParse(password);
  if (!passwordCheck.success) {
    throw new Error(`VORLDX_ADMIN_PASSWORD: ${passwordCheck.error.issues[0]?.message}`);
  }

  return { email: email.data, mobile: normalizeIndianMobile(mobile.data), password };
}

export type AdminBootstrapOutcome = "created" | "already_admin";

/**
 * Creates the VorldX admin account. Safe to re-run: an existing admin is left unchanged, so its
 * password is never reset, and an account that is not an admin is never promoted.
 */
export async function createVorldxAdmin(
  config: AdminBootstrapConfig,
): Promise<AdminBootstrapOutcome> {
  const byMobile = await findUserByMobile(config.mobile);
  if (byMobile) {
    if (byMobile.systemRole === "VORLDX_ADMIN") return "already_admin";
    throw new Error("VORLDX_ADMIN_MOBILE already belongs to a non-admin account. Nothing was changed.");
  }

  if (await findUserByEmail(config.email)) {
    throw new Error("VORLDX_ADMIN_EMAIL already belongs to another account. Nothing was changed.");
  }

  await upsertUser({
    name: "VorldX Admin",
    email: config.email,
    mobile: config.mobile,
    passwordPlain: config.password,
    systemRole: "VORLDX_ADMIN",
  });
  return "created";
}

if (require.main === module) {
  Promise.resolve()
    .then(() => {
      const config = readAdminBootstrapConfig();
      return createVorldxAdmin(config).then((outcome) => ({ outcome, email: config.email }));
    })
    .then(async ({ outcome, email }) => {
      console.log(
        outcome === "created"
          ? `[create-admin] Created VorldX admin ${email}.`
          : "[create-admin] A VorldX admin already uses this mobile. Nothing was changed.",
      );
      await closeDbPool();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("[create-admin] Failed:", err instanceof Error ? err.message : "unknown error");
      await closeDbPool();
      process.exit(1);
    });
}
