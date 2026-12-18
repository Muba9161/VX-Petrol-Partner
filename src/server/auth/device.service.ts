import crypto from "node:crypto";
import { recordAudit } from "@/server/audit/audit.service";
import { hashToken } from "@/server/lib/crypto";
import { ConflictError, NotFoundError, UnauthorizedError } from "@/server/lib/http";
import { assertDeviceLoginAllowed } from "@/server/redis/rate-limit";
import { findUserById, loadUserTenantContext } from "./auth.repository";
import { createSessionForUser } from "./auth.service";
import type { AuthContext, AuthSessionResult } from "./auth.types";
import type { DeviceLoginInput, DeviceRegisterInput } from "./auth.validation";
import {
  countActiveDevices,
  findActiveDeviceByHash,
  insertDeviceToken,
  listActiveDevices,
  markDeviceUsed,
  revokeDevice,
} from "./device.repository";

/** A device that is not opened for this long needs the password again. Each use extends it. */
export const DEVICE_TOKEN_TTL_DAYS = 90;
export const MAX_ACTIVE_DEVICES = 5;

const DEVICE_SIGN_IN_FAILED = "This device is no longer signed in. Use your password.";

interface RequestMeta {
  userAgent: string | null;
  ipAddress: string | null;
}

function nextExpiry(): Date {
  return new Date(Date.now() + DEVICE_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

function auditRole(ctx: AuthContext): string {
  return ctx.memberships[0]?.role ?? ctx.user.systemRole;
}

/** Creates the per-device credential for fingerprint sign-in. The raw token is returned once only. */
export async function registerDevice(
  ctx: AuthContext,
  input: DeviceRegisterInput,
  meta: RequestMeta,
) {
  if ((await countActiveDevices(ctx.user.id)) >= MAX_ACTIVE_DEVICES) {
    throw new ConflictError(
      `You can use fingerprint sign-in on up to ${MAX_ACTIVE_DEVICES} devices. Remove one first.`,
    );
  }

  const deviceToken = crypto.randomBytes(32).toString("base64url");
  const device = await insertDeviceToken({
    userId: ctx.user.id,
    tokenHash: hashToken(deviceToken),
    name: input.name,
    platform: input.platform,
    expiresAt: nextExpiry(),
  });

  await recordAudit({
    organizationId: ctx.organization?.id ?? null,
    actorUserId: ctx.user.id,
    actorRole: auditRole(ctx),
    action: "auth.device.register",
    resourceType: "device",
    resourceId: device.id,
    metadata: { platform: input.platform },
    ipAddress: meta.ipAddress,
  });

  return { device, deviceToken };
}

/** Signs in with a device credential. Every failure looks the same so nothing is disclosed. */
export async function loginWithDevice(
  input: DeviceLoginInput,
  meta: RequestMeta,
): Promise<AuthSessionResult> {
  const tokenHash = hashToken(input.deviceToken);
  await assertDeviceLoginAllowed({ tokenHash, ipAddress: meta.ipAddress });

  const device = await findActiveDeviceByHash(tokenHash);
  if (!device) throw new UnauthorizedError(DEVICE_SIGN_IN_FAILED);

  const user = await findUserById(device.userId);
  if (!user || user.status !== "active") throw new UnauthorizedError(DEVICE_SIGN_IN_FAILED);

  await markDeviceUsed(device.id, nextExpiry());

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
    metadata: { method: "device", deviceId: device.id },
    ipAddress: meta.ipAddress,
  });

  return session;
}

export function listDevices(ctx: AuthContext) {
  return listActiveDevices(ctx.user.id);
}

export async function removeDevice(ctx: AuthContext, deviceId: string, meta: RequestMeta) {
  if (!(await revokeDevice(ctx.user.id, deviceId))) {
    throw new NotFoundError("Device not found.");
  }

  await recordAudit({
    organizationId: ctx.organization?.id ?? null,
    actorUserId: ctx.user.id,
    actorRole: auditRole(ctx),
    action: "auth.device.revoke",
    resourceType: "device",
    resourceId: deviceId,
    ipAddress: meta.ipAddress,
  });
}
