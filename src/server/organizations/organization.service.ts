import { recordAudit } from "@/server/audit/audit.service";
import { toSafeOrganization } from "@/server/auth/auth.service";
import type { AuthContext } from "@/server/auth/auth.types";
import { requireOrgRole } from "@/server/auth/guards";
import { ConflictError, NotFoundError } from "@/server/lib/http";
import {
  createOrganizationWithOwnerTx,
  findOrganizationByOwnerUserId,
  updateOrganizationById,
} from "./organization.repository";
import type { CreateOrganizationInput, UpdateOrganizationInput } from "./organization.validation";

export function getCurrentOrganization(ctx: AuthContext) {
  if (!ctx.organization) {
    throw new NotFoundError("No organization is linked to this account yet.");
  }
  return ctx.organization;
}

export async function createOrganizationForUser(
  ctx: AuthContext,
  input: CreateOrganizationInput,
  meta: { ipAddress: string | null },
) {
  const existing = await findOrganizationByOwnerUserId(ctx.user.id);
  if (existing || ctx.organization) {
    throw new ConflictError("An organization already exists for your account.");
  }

  const created = await createOrganizationWithOwnerTx({
    ownerUserId: ctx.user.id,
    name: input.name,
  });

  await recordAudit({
    organizationId: created.id,
    actorUserId: ctx.user.id,
    actorRole: "Owner",
    action: "organization.create",
    resourceType: "organization",
    resourceId: created.id,
    metadata: { name: created.name },
    ipAddress: meta.ipAddress,
  });

  return toSafeOrganization(created)!;
}

export async function updateCurrentOrganization(
  ctx: AuthContext,
  input: UpdateOrganizationInput,
  meta: { ipAddress: string | null },
) {
  const org = requireOrgRole(ctx, ["Owner"]);
  const updated = await updateOrganizationById(org.id, input.name);
  if (!updated) {
    throw new NotFoundError("Organization not found.");
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: "Owner",
    action: "organization.update",
    resourceType: "organization",
    resourceId: org.id,
    metadata: { name: input.name },
    ipAddress: meta.ipAddress,
  });

  return toSafeOrganization(updated)!;
}
