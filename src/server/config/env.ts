import { z } from "zod";

const emptyToUndefined = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    schema.optional(),
  );

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  OTP_PEPPER: z.string().min(16, "OTP_PEPPER must be at least 16 characters"),
  DATA_ENCRYPTION_KEY: emptyToUndefined(z.string().min(32)),
  S3_ENDPOINT: emptyToUndefined(z.string().url()),
  S3_REGION: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().min(1).default("ap-south-1"),
  ),
  S3_BUCKET: emptyToUndefined(z.string().min(1)),
  S3_ACCESS_KEY_ID: emptyToUndefined(z.string().min(1)),
  S3_SECRET_ACCESS_KEY: emptyToUndefined(z.string().min(1)),
  SMTP_HOST: emptyToUndefined(z.string().min(1)),
  SMTP_PORT: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.coerce.number().int().min(1).max(65535).optional(),
  ),
  SMTP_USER: emptyToUndefined(z.string().min(1)),
  SMTP_PASS: emptyToUndefined(z.string().min(1)),
  EMAIL_FROM: emptyToUndefined(z.string().min(1)),
  SMTP_FROM: emptyToUndefined(z.string().min(1)),
  CASHFREE_CLIENT_ID: emptyToUndefined(z.string().min(1)),
  CASHFREE_CLIENT_SECRET: emptyToUndefined(z.string().min(1)),
  CASHFREE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  SUPPLIER_GST_STATE_CODE: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().regex(/^[0-9]{2}$/, "SUPPLIER_GST_STATE_CODE must be a 2-digit GST state code").default("09"),
  ),
  FEATURE_WAY2API_ENABLED: z.enum(["true", "false"]).default("false"),
  FEATURE_DIGILOCKER_ENABLED: z.enum(["true", "false"]).default("false"),
  SAARTHI_API_KEY: emptyToUndefined(z.string().min(16)),
  NEXT_PUBLIC_APP_URL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().url().default("http://localhost:3000"),
  ),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

/**
 * Lazily validates and caches server environment variables so Next.js static builds
 * do not fail when runtime-only secrets are absent, while runtime calls fail fast.
 */
export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server environment configuration: ${issues}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetServerEnvCache(): void {
  cachedEnv = null;
}

export function getAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}
