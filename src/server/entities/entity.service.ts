import type { businessEntities } from "@/db/schema";
import { recordAudit } from "@/server/audit/audit.service";
import type { AuthContext } from "@/server/auth/auth.types";
import { requireOrgContext, requireOrgRole } from "@/server/auth/guards";
import { syncChecklistForOutlet } from "@/server/documents/document.service";
import { encryptPan, hashPan, maskPan } from "@/server/lib/crypto";
import { ConflictError, NotFoundError } from "@/server/lib/http";
import { listOutletsByEntityInOrg } from "@/server/outlets/outlet.repository";
import {
  findBusinessEntityByPanHash,
  findBusinessEntityInOrg,
  insertBusinessEntity,
  listBusinessEntitiesByOrg,
  updateBusinessEntityInOrg,
} from "./entity.repository";
import type { CreateEntityInput, UpdateEntityInput } from "./entity.validation";

type EntityRow = typeof businessEntities.$inferSelect;

export interface SafeBusinessEntity {
  id: string;
  organizationId: string;
  legalName: string;
  entityType: EntityRow["entityType"];
  panMasked: string;
  gstin: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toSafeBusinessEntity(row: EntityRow): SafeBusinessEntity {
  return {
    id: row.id,
    organizationId: row.organizationId,
    legalName: row.legalName,
    entityType: row.entityType,
    panMasked: row.panMasked,
    gstin: row.gstin,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listEntities(ctx: AuthContext): Promise<SafeBusinessEntity[]> {
  const org = requireOrgContext(ctx);
  const rows = await listBusinessEntitiesByOrg(org.id);
  return rows.map(toSafeBusinessEntity);
}

export async function createEntity(
  ctx: AuthContext,
  input: CreateEntityInput,
  meta: { ipAddress: string | null },
): Promise<SafeBusinessEntity> {
  const org = requireOrgRole(ctx, ["Owner", "General manager"]);
  const panHash = hashPan(input.pan);
  const existing = await findBusinessEntityByPanHash(org.id, panHash);
  if (existing) {
    throw new ConflictError("A business entity with this PAN already exists in your organization.", {
      pan: "This PAN is already registered on your organization.",
    });
  }

  const created = await insertBusinessEntity({
    organizationId: org.id,
    legalName: input.legalName,
    entityType: input.entityType,
    panEncrypted: encryptPan(input.pan),
    panMasked: maskPan(input.pan),
    panHash,
    gstin: input.gstin && input.gstin.length > 0 ? input.gstin : null,
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "entity.create",
    resourceType: "business_entity",
    resourceId: created.id,
    metadata: { entityType: created.entityType, panMasked: created.panMasked },
    ipAddress: meta.ipAddress,
  });

  return toSafeBusinessEntity(created);
}

export async function updateEntity(
  ctx: AuthContext,
  entityId: string,
  input: UpdateEntityInput,
  meta: { ipAddress: string | null },
): Promise<SafeBusinessEntity> {
  const org = requireOrgRole(ctx, ["Owner", "General manager"]);
  const existing = await findBusinessEntityInOrg(org.id, entityId);
  if (!existing) {
    throw new NotFoundError("Business entity not found.");
  }

  const patch: Parameters<typeof updateBusinessEntityInOrg>[2] = {};
  if (input.legalName !== undefined) patch.legalName = input.legalName;
  if (input.entityType !== undefined) patch.entityType = input.entityType;
  if (input.gstin !== undefined) {
    patch.gstin = input.gstin && input.gstin.length > 0 ? input.gstin : null;
  }

  const updated = await updateBusinessEntityInOrg(org.id, entityId, patch);
  if (!updated) {
    throw new NotFoundError("Business entity not found.");
  }

  if (input.entityType !== undefined || input.gstin !== undefined) {
    const entityOutlets = await listOutletsByEntityInOrg(org.id, updated.id);
    await Promise.all(
      entityOutlets.map((outlet) =>
        syncChecklistForOutlet({
          organizationId: org.id,
          businessEntityId: updated.id,
          outletId: outlet.id,
          entityType: updated.entityType,
          omcBrand: outlet.omcBrand,
          hasGstin: Boolean(updated.gstin),
        }),
      ),
    );
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "entity.update",
    resourceType: "business_entity",
    resourceId: updated.id,
    metadata: { updatedFields: Object.keys(patch) },
    ipAddress: meta.ipAddress,
  });

  return toSafeBusinessEntity(updated);
}
