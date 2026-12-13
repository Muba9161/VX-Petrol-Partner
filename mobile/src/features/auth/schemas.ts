import { z } from "zod";
import { EMAIL_RE, MOBILE_RE, mobileDigits } from "@/lib/format";

/** Same rules and messages as the server (`src/server/auth/auth.validation.ts`). */
const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Password must be at most 128 characters.");

const identitySchema = z
  .string()
  .trim()
  .min(3, "Enter your email or 10-digit mobile number.")
  .refine((value) => EMAIL_RE.test(value) || MOBILE_RE.test(mobileDigits(value)), {
    message: "Enter a valid email address or 10-digit mobile number.",
  })
  .transform((value) => (value.includes("@") ? value.toLowerCase() : mobileDigits(value)));

export const signInSchema = z.object({
  identity: identitySchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((value) => EMAIL_RE.test(value), { message: "Enter a valid email address." });

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: emailSchema,
  mobile: z
    .string()
    .transform(mobileDigits)
    .refine((value) => MOBILE_RE.test(value), {
      message: "Enter a valid 10-digit Indian mobile number starting with 6–9.",
    }),
  password: passwordSchema,
  organizationName: z
    .string()
    .trim()
    .max(160)
    .transform((value) => (value === "" ? undefined : value))
    .refine((value) => value === undefined || value.length >= 2, {
      message: "Use at least 2 characters.",
    }),
  termsAccepted: z.boolean().refine((value) => value, { message: "Accept the terms to continue." }),
});

/** Step one of the email-code flows: where to send the code. */
export const codeRequestFormSchema = z.object({ email: emailSchema });

const codeSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code.");

export const codeSignInSchema = z.object({ email: emailSchema, code: codeSchema });

export const passwordResetFormSchema = z.object({
  email: emailSchema,
  code: codeSchema,
  newPassword: z
    .string()
    .min(8, "Enter a new password of at least 8 characters.")
    .max(128, "Password must be at most 128 characters."),
});

/** Turns a failed parse into `{ field: first message }`, like the server's field errors. */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}
