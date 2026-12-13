import { z } from "zod";
import { MEMBERSHIP_ROLES, SYSTEM_ROLES } from "./roles";

const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  mobile: z.string(),
  systemRole: z.enum(SYSTEM_ROLES),
  emailVerifiedAt: z.string().nullable(),
  mobileVerifiedAt: z.string().nullable(),
  status: z.enum(["active", "suspended"]),
});

const organizationSchema = z.object({
  id: z.string(),
  ownerUserId: z.string(),
  name: z.string(),
  status: z.enum(["active", "suspended"]),
  foundingOfferClaimed: z.boolean(),
});

const membershipSchema = z.object({
  id: z.string(),
  organizationId: z.string(),
  userId: z.string(),
  outletId: z.string().nullable(),
  role: z.enum(MEMBERSHIP_ROLES),
  status: z.enum(["invited", "active", "deactivated"]),
});

/** Who is signed in: `GET /api/v1/auth/me`. */
export const sessionSchema = z.object({
  user: userSchema,
  organization: organizationSchema.nullable(),
  memberships: z.array(membershipSchema),
});

/** Sign-in, register and device sign-in answer with the session plus the token (X-Client: mobile). */
export const signInResponseSchema = sessionSchema.extend({ sessionToken: z.string().min(1) });

export const deviceRegistrationSchema = z.object({
  device: z.object({ id: z.string(), name: z.string(), platform: z.string() }),
  deviceToken: z.string().min(32),
});

/** `POST /api/v1/auth/otp/request`: the same answer whether or not the email has an account. */
export const codeRequestSchema = z.object({ message: z.string(), expiresInSeconds: z.number() });

/** `POST /api/v1/auth/otp/verify` with purpose `password_reset`. */
export const passwordResetSchema = z.object({ reset: z.literal(true), message: z.string() });

export type Session = z.infer<typeof sessionSchema>;
export type SignInResponse = z.infer<typeof signInResponseSchema>;
export type DeviceRegistration = z.infer<typeof deviceRegistrationSchema>;
