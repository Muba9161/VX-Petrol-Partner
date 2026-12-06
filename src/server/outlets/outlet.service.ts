import type { outlets } from "@/db/schema";
import { recordAudit } from "@/server/audit/audit.service";
import { invalidateSaarthiCache } from "@/server/availability/saarthi.cache";
import { recordSaarthiSyncForOutlet } from "@/server/availability/saarthi.service";
import type { AuthContext } from "@/server/auth/auth.types";
import {
  getPermittedOutletIds,
  requireOrgContext,
} from "@/server/auth/guards";
import {
  assertOutletPermission,
  requireOrgPermission,
} from "@/server/auth/permissions";
import { syncChecklistForOutlet } from "@/server/documents/document.service";
import { findBusinessEntityInOrg } from "@/server/entities/entity.repository";
import { ConflictError, NotFoundError } from "@/server/lib/http";
import type { FuelId } from "@/types/domain";
import {
  findOutletById,
  findOutletByLabelInOrg,
  insertOutlet,
  listOutletsByOrg,
  updateOutletInOrg,
} from "./outlet.repository";
import type { CreateOutletInput, UpdateOutletInput } from "./outlet.validation";

type OutletRow = typeof outlets.$inferSelect;

export interface SafeOutlet {
  id: string;
  organizationId: string;
  businessEntityId: string;
  name: string;
  label: string;
  omcBrand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  hours: string;
  fuels: FuelId[];
  facilities: string[];
  isOpen: boolean;
  saarthiVisibilityEnabled: boolean;
  verificationStatus: OutletRow["verificationStatus"];
  createdAt: string;
  updatedAt: string;
}

export function toSafeOutlet(row: OutletRow): SafeOutlet {
  return {
    id: row.id,
    organizationId: row.organizationId,
    businessEntityId: row.businessEntityId,
    name: row.name,
    label: row.label,
    omcBrand: row.omcBrand,
    address: row.address,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    latitude: row.latitude,
    longitude: row.longitude,
    hours: row.hours,
    fuels: row.fuels,
    facilities: row.facilities,
    isOpen: row.isOpen,
    saarthiVisibilityEnabled: row.saarthiVisibilityEnabled,
    verificationStatus: row.verificationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listOutlets(ctx: AuthContext): Promise<SafeOutlet[]> {
  const org = requireOrgContext(ctx);
  const permittedIds = getPermittedOutletIds(ctx);
  const rows = await listOutletsByOrg(org.id, permittedIds);
  return rows.map(toSafeOutlet);
}

export async function getOutlet(ctx: AuthContext, outletId: string): Promise<SafeOutlet> {
  const row = await findOutletById(outletId);
  assertOutletPermission(ctx, row, "outlets:read");
  return toSafeOutlet(row!);
}

export async function createOutlet(
  ctx: AuthContext,
  input: CreateOutletInput,
  meta: { ipAddress: string | null },
): Promise<SafeOutlet> {
  const org = requireOrgPermission(ctx, "outlets:write");

  const entity = await findBusinessEntityInOrg(org.id, input.businessEntityId);
  if (!entity) {
    throw new NotFoundError("Business entity not found.");
  }

  const labelClash = await findOutletByLabelInOrg(org.id, input.label);
  if (labelClash) {
    throw new ConflictError("Another outlet already uses this short name.", {
      label: "Another outlet already uses this short name.",
    });
  }

  const created = await insertOutlet({
    organizationId: org.id,
    businessEntityId: entity.id,
    name: input.name,
    label: input.label,
    omcBrand: input.omcBrand,
    address: input.address,
    city: input.city,
    state: input.state,
    pincode: input.pincode,
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    hours: input.hours,
    fuels: input.fuels,
    facilities: input.facilities ?? [],
    isOpen: input.isOpen ?? true,
  });

  await syncChecklistForOutlet({
    organizationId: org.id,
    businessEntityId: entity.id,
    outletId: created.id,
    entityType: entity.entityType,
    omcBrand: created.omcBrand,
    hasGstin: Boolean(entity.gstin),
  });

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "outlet.create",
    resourceType: "outlet",
    resourceId: created.id,
    metadata: { label: created.label, city: created.city, omcBrand: created.omcBrand },
    ipAddress: meta.ipAddress,
  });

  return toSafeOutlet(created);
}

export async function updateOutlet(
  ctx: AuthContext,
  outletId: string,
  input: UpdateOutletInput,
  meta: { ipAddress: string | null },
): Promise<SafeOutlet> {
  const existing = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, existing, "outlets:write");

  if (input.businessEntityId) {
    const entity = await findBusinessEntityInOrg(org.id, input.businessEntityId);
    if (!entity) {
      throw new NotFoundError("Business entity not found.");
    }
  }

  if (input.label && input.label.toLowerCase() !== existing!.label.toLowerCase()) {
    const labelClash = await findOutletByLabelInOrg(org.id, input.label);
    if (labelClash && labelClash.id !== outletId) {
      throw new ConflictError("Another outlet already uses this short name.", {
        label: "Another outlet already uses this short name.",
      });
    }
  }

  const patch: Parameters<typeof updateOutletInOrg>[2] = {};
  if (input.businessEntityId !== undefined) patch.businessEntityId = input.businessEntityId;
  if (input.name !== undefined) patch.name = input.name;
  if (input.label !== undefined) patch.label = input.label;
  if (input.omcBrand !== undefined) patch.omcBrand = input.omcBrand;
  if (input.address !== undefined) patch.address = input.address;
  if (input.city !== undefined) patch.city = input.city;
  if (input.state !== undefined) patch.state = input.state;
  if (input.pincode !== undefined) patch.pincode = input.pincode;
  if (input.latitude !== undefined) patch.latitude = input.latitude;
  if (input.longitude !== undefined) patch.longitude = input.longitude;
  if (input.hours !== undefined) patch.hours = input.hours;
  if (input.fuels !== undefined) patch.fuels = input.fuels;
  if (input.facilities !== undefined) patch.facilities = input.facilities;
  if (input.isOpen !== undefined) patch.isOpen = input.isOpen;
  if (input.saarthiVisibilityEnabled !== undefined) {
    patch.saarthiVisibilityEnabled = input.saarthiVisibilityEnabled;
  }

  const updated = await updateOutletInOrg(org.id, outletId, patch);
  if (!updated) {
    throw new NotFoundError("Outlet not found.");
  }

  if (input.businessEntityId !== undefined || input.omcBrand !== undefined) {
    const entity = await findBusinessEntityInOrg(org.id, updated.businessEntityId);
    if (entity) {
      await syncChecklistForOutlet({
        organizationId: org.id,
        businessEntityId: entity.id,
        outletId: updated.id,
        entityType: entity.entityType,
        omcBrand: updated.omcBrand,
        hasGstin: Boolean(entity.gstin),
      });
    }
  }

  await recordAudit({
    organizationId: org.id,
    actorUserId: ctx.user.id,
    actorRole: ctx.memberships[0]?.role ?? "Owner",
    action: "outlet.update",
    resourceType: "outlet",
    resourceId: updated.id,
    metadata: { updatedFields: Object.keys(patch) },
    ipAddress: meta.ipAddress,
  });

  const isEligibilityTrigger =
    input.isOpen !== undefined || input.saarthiVisibilityEnabled !== undefined;
  try {
    await recordSaarthiSyncForOutlet({
      outletId: updated.id,
      syncType: isEligibilityTrigger ? "eligibility_change" : "profile_update",
      outlet: updated,
    });
  } catch (err) {
    await invalidateSaarthiCache(updated.id);
    if (process.env.NODE_ENV !== "test") {
      console.warn(
        "[saarthi-sync] skipped on outlet update:",
        err instanceof Error ? err.message : "unknown error",
      );
    }
  }

  return toSafeOutlet(updated);
}
