import { z } from "zod";
import { EMAIL_RE, MOBILE_RE } from "@/lib/format";

export const indianMobileInputSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s-]/g, ""))
  .refine((val) => /^(?:\+91|91)?[6-9]\d{9}$/.test(val), {
    message: "Enter a valid 10-digit Indian mobile number starting with 6–9.",
  });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((val) => EMAIL_RE.test(val), {
    message: "Enter a valid email address.",
  });

export const identitySchema = z
  .string()
  .trim()
  .min(3, "Enter your email or 10-digit mobile number.")
  .refine(
    (val) => {
      const cleaned = val.replace(/[\s-]/g, "");
      return EMAIL_RE.test(val.toLowerCase()) || MOBILE_RE.test(cleaned) || /^(?:\+91|91)?[6-9]\d{9}$/.test(cleaned);
    },
    { message: "Enter a valid email address or 10-digit mobile number." },
  );

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Password must be at most 128 characters.");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: emailSchema,
  mobile: indianMobileInputSchema,
  password: passwordSchema,
  organizationName: z.string().trim().min(2).max(160).optional(),
  termsAccepted: z
    .boolean()
    .refine((val) => val === true, { message: "Accept the terms to continue." }),
});

export const loginSchema = z.object({
  identity: identitySchema,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const otpPurposeSchema = z.enum(["login", "password_reset"]);

export const otpRequestSchema = z.object({
  email: emailSchema,
  purpose: otpPurposeSchema,
});

export const otpVerifySchema = z
  .object({
    email: emailSchema,
    purpose: otpPurposeSchema,
    code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
    newPassword: passwordSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.purpose === "password_reset" && !data.newPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["newPassword"],
        message: "Enter a new password of at least 8 characters.",
      });
    }
  });

export const inviteAcceptSchema = z.object({
  token: z.string().trim().min(16, "Invalid invite link."),
  password: passwordSchema,
});

export const deviceRegisterSchema = z.object({
  name: z.string().trim().min(1, "Enter a device name.").max(80),
  platform: z.enum(["ios", "android"]),
});

export const deviceLoginSchema = z.object({
  deviceToken: z.string().trim().min(32).max(128),
});

export const deviceIdSchema = z.string().uuid("Invalid device.");

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type OtpRequestInput = z.infer<typeof otpRequestSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type InviteAcceptInput = z.infer<typeof inviteAcceptSchema>;
export type DeviceRegisterInput = z.infer<typeof deviceRegisterSchema>;
export type DeviceLoginInput = z.infer<typeof deviceLoginSchema>;
