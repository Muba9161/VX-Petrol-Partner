import crypto from "node:crypto";
import { getDb } from "@/db";
import type { organizations, outletMemberships, users } from "@/db/schema";
import { recordAudit } from "@/server/audit/audit.service";
import {
  hashPassword,
  hashToken,
  maskMobile,
  normalizeIndianMobile,
  verifyPassword,
} from "@/server/lib/crypto";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "@/server/lib/http";
import { createOtpChallenge, verifyOtpChallenge } from "@/server/redis/otp.store";
import { assertPasswordLoginAllowed, releasePasswordLoginAttempt } from "@/server/redis/rate-limit";
import { cacheActiveSession, markSessionRevokedInCache } from "@/server/redis/session.cache";
import {
  acceptInviteTx,
  createOwnerAccountTx,
  findInviteWithContextByHash,
  findUserByEmail,
  findUserByMobile,
  insertSession,
  loadUserTenantContext,
  revokeAllUserSessions,
  revokeSessionByJti,
  updateUserPassword,
} from "./auth.repository";
import type {
  AuthContext,
  AuthSessionResult,
  InviteAcceptAccount,
  InvitePreview,
  SafeMembership,
  SafeOrganization,
  SafeUser,
} from "./auth.types";
import { revokeAllUserDevices } from "./device.repository";
import type {
  InviteAcceptInput,
  LoginInput,
  OtpRequestInput,
  OtpVerifyInput,
  RegisterInput,
} from "./auth.validation";
import { SESSION_TTL_SECONDS, signSessionJwt } from "./jwt";
import {
  dispatchOtpCode,
  isOtpDeliveryConfigured,
} from "./otp.delivery";

type UserRow = typeof users.$inferSelect;
type OrgRow = typeof organizations.$inferSelect;
type MembershipRow = typeof outletMemberships.$inferSelect;

export function toSafeUser(row: UserRow): SafeUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    mobile: row.mobile,
    systemRole: row.systemRole,
    emailVerifiedAt: row.emailVerifiedAt ? row.emailVerifiedAt.toISOString() : null,
    mobileVerifiedAt: row.mobileVerifiedAt ? row.mobileVerifiedAt.toISOString() : null,
    status: row.status,
  };
}

export function toSafeOrganization(row: OrgRow | null): SafeOrganization | null {
  if (!row) return null;
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    name: row.name,
    status: row.status,
    foundingOfferClaimed: row.foundingOfferClaimed,
  };
}

export function toSafeMembership(row: MembershipRow): SafeMembership {
  return {
    id: row.id,
    organizationId: row.organizationId,
    userId: row.userId,
    outletId: row.outletId,
    role: row.role,
    status: row.status,
  };
}

interface ResolvedIdentity {
  channel: "email" | "sms";
  normalized: string;
}

function resolveIdentity(identity: string): ResolvedIdentity {
  const trimmed = identity.trim();
  if (trimmed.includes("@")) {
    return { channel: "email", normalized: trimmed.toLowerCase() };
  }
  return { channel: "sms", normalized: normalizeIndianMobile(trimmed) };
}

async function findUserByIdentity({ channel, normalized }: ResolvedIdentity): Promise<UserRow | null> {
  return channel === "email" ? findUserByEmail(normalized) : findUserByMobile(normalized);
}

export async function createSessionForUser(params: {
  user: UserRow;
  organization: OrgRow | null;
  memberships: MembershipRow[];
  userAgent: string | null;
  ipAddress: string | null;
}): Promise<AuthSessionResult> {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await insertSession({
    userId: params.user.id,
    tokenJti: jti,
    expiresAt,
    userAgent: params.userAgent,
    ipAddress: params.ipAddress,
  });

  await cacheActiveSession(jti, params.user.id, SESSION_TTL_SECONDS);

  const token = await signSessionJwt({
    sub: params.user.id,
    jti,
    sysRole: params.user.systemRole,
  });

  return {
    token,
    context: {
      user: toSafeUser(params.user),
      sessionJti: jti,
      organization: toSafeOrganization(params.organization),
      memberships: params.memberships.map(toSafeMembership),
    },
  };
}

export async function registerOwner(
  input: RegisterInput,
  meta: { userAgent: string | null; ipAddress: string | null },
): Promise<AuthSessionResult> {
  const normalizedMobile = normalizeIndianMobile(input.mobile);
  const normalizedEmail = input.email.toLowerCase();

  const [existingEmail, existingMobile] = await Promise.all([
    findUserByEmail(normalizedEmail),
    findUserByMobile(normalizedMobile),
  ]);

  if (existingEmail) {
    throw new ConflictError("An account with this email already exists.", {
      email: "This email is already registered. Sign in instead.",
    });
  }
  if (existingMobile) {
    throw new ConflictError("An account with this mobile number already exists.", {
      mobile: "This mobile number is already registered. Sign in instead.",
    });
  }

  const passwordHash = await hashPassword(input.password);
  const organizationName = input.organizationName?.trim() || `${input.name}'s Stations`;

  const created = await createOwnerAccountTx({
    name: input.name,
    email: normalizedEmail,
    mobile: normalizedMobile,
    passwordHash,
    organizationName,
  });

  await recordAudit({
    organizationId: created.organization.id,
    actorUserId: created.user.id,
    actorRole: "Owner",
    action: "auth.register",
    resourceType: "organization",
    resourceId: created.organization.id,
    metadata: { systemRole: created.user.systemRole },
    ipAddress: meta.ipAddress,
  });

  return createSessionForUser({
    user: created.user,
    organization: created.organization,
    memberships: [created.membership],
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });
}

export async function loginWithPassword(
  input: LoginInput,
  meta: { userAgent: string | null; ipAddress: string | null },
): Promise<AuthSessionResult> {
  const identity = resolveIdentity(input.identity);
  await assertPasswordLoginAllowed({
    normalizedIdentity: identity.normalized,
    ipAddress: meta.ipAddress,
  });

  const user = await findUserByIdentity(identity);
  if (!user || !user.passwordHash) {
    throw new UnauthorizedError("Incorrect email/mobile or password.");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError("Incorrect email/mobile or password.");
  }

  if (user.status !== "active") {
    throw new ForbiddenError("Your account has been suspended. Contact VorldX support.");
  }
  await releasePasswordLoginAttempt({
    normalizedIdentity: identity.normalized,
    ipAddress: meta.ipAddress,
  });

  const tenant = await loadUserTenantContext(user.id);
  const result = await createSessionForUser({
    user,
    organization: tenant.organization,
    memberships: tenant.memberships,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  await recordAudit({
    organizationId: tenant.organization?.id ?? null,
    actorUserId: user.id,
    actorRole: tenant.memberships[0]?.role ?? user.systemRole,
    action: "auth.login",
    resourceType: "user",
    resourceId: user.id,
    metadata: { method: "password" },
    ipAddress: meta.ipAddress,
  });

  return result;
}

export async function requestOtp(
  input: OtpRequestInput,
  meta: { ipAddress: string | null },
): Promise<{ message: string; expiresInSeconds: number }> {
  const email = input.email.trim().toLowerCase();

  // Fail closed identically for every email before touching user records so production
  // without SMTP cannot leak whether an address is registered.
  if (process.env.NODE_ENV === "production" && !isOtpDeliveryConfigured()) {
    throw new ServiceUnavailableError(
      "OTP_PROVIDER_UNCONFIGURED",
      "Email OTP delivery (SMTP) is not configured yet.",
    );
  }

  const { code, expiresInSeconds } = await createOtpChallenge({
    purpose: input.purpose,
    email,
    ipAddress: meta.ipAddress,
  });

  const user = await findUserByEmail(email);
  if (user && user.status === "active") {
    await dispatchOtpCode({
      email,
      purpose: input.purpose,
      code,
      expiresInSeconds,
    });
  }

  return {
    message: "If an active account matches that email address, a 6-digit verification code has been sent.",
    expiresInSeconds,
  };
}

export async function verifyOtpAndAct(
  input: OtpVerifyInput,
  meta: { userAgent: string | null; ipAddress: string | null },
): Promise<
  | { purpose: "login"; session: AuthSessionResult }
  | { purpose: "password_reset"; reset: true }
> {
  const email = input.email.trim().toLowerCase();
  const validCode = await verifyOtpChallenge({
    purpose: input.purpose,
    email,
    code: input.code,
  });

  if (!validCode) {
    throw new UnauthorizedError("Invalid or expired verification code.");
  }

  const user = await findUserByEmail(email);
  if (!user) {
    throw new UnauthorizedError("Invalid or expired verification code.");
  }
  if (user.status !== "active") {
    throw new ForbiddenError("Your account has been suspended. Contact VorldX support.");
  }

  if (input.purpose === "password_reset") {
    const newHash = await hashPassword(input.newPassword!);
    const revokedJtis = await getDb().transaction(async (tx) => {
      await updateUserPassword(user.id, newHash, tx);
      await revokeAllUserDevices(user.id, tx);
      return revokeAllUserSessions(user.id, tx);
    });
    await Promise.all(
      revokedJtis.map((jti) => markSessionRevokedInCache(jti, user.id, SESSION_TTL_SECONDS)),
    );

    await recordAudit({
      organizationId: null,
      actorUserId: user.id,
      actorRole: user.systemRole,
      action: "auth.password_reset",
      resourceType: "user",
      resourceId: user.id,
      metadata: { revokedSessions: revokedJtis.length },
      ipAddress: meta.ipAddress,
    });

    return { purpose: "password_reset", reset: true };
  }

  const tenant = await loadUserTenantContext(user.id);
  const session = await createSessionForUser({
    user,
    organization: tenant.organization,
    memberships: tenant.memberships,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  await recordAudit({
    organizationId: tenant.organization?.id ?? null,
    actorUserId: user.id,
    actorRole: tenant.memberships[0]?.role ?? user.systemRole,
    action: "auth.login",
    resourceType: "user",
    resourceId: user.id,
    metadata: { method: "otp" },
    ipAddress: meta.ipAddress,
  });

  return { purpose: "login", session };
}

export async function getInvitePreview(rawToken: string): Promise<InvitePreview> {
  if (!rawToken || rawToken.length < 16) {
    throw new ValidationError("Invite link is invalid.");
  }
  const found = await findInviteWithContextByHash(hashToken(rawToken));
  if (!found) {
    throw new NotFoundError("This invite link is invalid or no longer exists.");
  }
  if (found.invite.acceptedAt) {
    throw new ConflictError("This invite has already been accepted. Sign in instead.");
  }
  if (found.invite.expiresAt.getTime() <= Date.now()) {
    throw new ValidationError("This invite link has expired. Ask your outlet owner for a new invite.");
  }

  return {
    organizationName: found.organizationName,
    outletName: found.outletName,
    role: found.invite.role,
    maskedMobile: maskMobile(found.invite.mobile),
    inviteeName: found.invite.name,
    hasExistingAccount: (await findUserByMobile(found.invite.mobile)) !== null,
  };
}

/**
 * The raw invite link is returned to the inviter, so holding it proves nothing about who owns the
 * mobile number. An existing account may join only with its own password, which is never changed here.
 */
async function resolveInviteAccount(mobile: string, password: string): Promise<InviteAcceptAccount> {
  const existingUser = await findUserByMobile(mobile);
  if (!existingUser) {
    return { kind: "new", passwordHash: await hashPassword(password) };
  }
  if (!existingUser.passwordHash || !(await verifyPassword(password, existingUser.passwordHash))) {
    throw new UnauthorizedError(
      "This mobile number already has a Petrol Partner account. Enter that account's password to accept the invite.",
    );
  }
  return { kind: "existing", userId: existingUser.id };
}

export async function acceptStaffInvite(
  input: InviteAcceptInput,
  meta: { userAgent: string | null; ipAddress: string | null },
): Promise<AuthSessionResult> {
  const found = await findInviteWithContextByHash(hashToken(input.token));
  if (!found) {
    throw new NotFoundError("This invite link is invalid or no longer exists.");
  }
  if (found.invite.acceptedAt) {
    throw new ConflictError("This invite has already been accepted. Sign in instead.");
  }
  if (found.invite.expiresAt.getTime() <= Date.now()) {
    throw new ValidationError("This invite link has expired. Ask your outlet owner for a new invite.");
  }

  const user = await acceptInviteTx({
    inviteId: found.invite.id,
    organizationId: found.invite.organizationId,
    outletId: found.invite.outletId,
    name: found.invite.name,
    mobile: found.invite.mobile,
    role: found.invite.role,
    account: await resolveInviteAccount(found.invite.mobile, input.password),
  });
  if (!user) {
    throw new ConflictError("The account for this mobile number changed. Open the invite link again.");
  }

  if (user.status !== "active") {
    throw new ForbiddenError("Your account has been suspended. Contact VorldX support.");
  }

  const tenant = await loadUserTenantContext(user.id);

  await recordAudit({
    organizationId: found.invite.organizationId,
    actorUserId: user.id,
    actorRole: found.invite.role,
    action: "auth.invite.accept",
    resourceType: "staff_invite",
    resourceId: found.invite.id,
    metadata: { outletId: found.invite.outletId, role: found.invite.role },
    ipAddress: meta.ipAddress,
  });

  return createSessionForUser({
    user,
    organization: tenant.organization,
    memberships: tenant.memberships,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });
}

export async function logoutSession(jti: string, userId: string): Promise<void> {
  await revokeSessionByJti(jti);
  await markSessionRevokedInCache(jti, userId, SESSION_TTL_SECONDS);
}

export function serializeMePayload(ctx: AuthContext) {
  return {
    user: ctx.user,
    organization: ctx.organization,
    memberships: ctx.memberships,
  };
}
