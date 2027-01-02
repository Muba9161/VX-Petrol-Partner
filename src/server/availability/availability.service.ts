import type {
  AvailabilitySource,
  AvailabilityState,
  FuelCode,
  SaarthiSyncStatus,
  SaarthiSyncType,
} from "@/db/schema/enums";
import type { AuthContext } from "@/server/auth/auth.types";
import { assertOutletPermission } from "@/server/auth/permissions";
import { NotFoundError, ValidationError } from "@/server/lib/http";
import { findOutletById } from "@/server/outlets/outlet.repository";
import {
  findOrganizationById,
  insertSaarthiSyncLog,
  listAvailabilityLogsForOutlet,
  listAvailabilityRowsForOutlet,
  listSaarthiSyncLogsForOutlet,
  upsertAvailabilityAndLogTx,
} from "./availability.repository";
import type {
  AvailabilityUpdateInput,
  ClientAvailabilitySource,
} from "./availability.validation";
import {
  evaluateSaarthiEligibilityForOutlet,
  type EligibilityCondition,
} from "./eligibility.service";
import {
  computeFreshness,
  type FreshnessBucket,
  type FreshnessTone,
} from "./freshness.service";
import { invalidateSaarthiCache } from "./saarthi.cache";
import {
  buildSaarthiPublicOutletPayload,
  type SaarthiPublicOutletPayload,
} from "./saarthi.service";

export interface FuelAvailabilityItemDto {
  fuelCode: FuelCode;
  state: AvailabilityState;
  freshness: FreshnessBucket;
  freshnessLabel: string;
  tone: FreshnessTone;
  ageMinutes: number | null;
  reportedAt: string | null;
  updateSource: AvailabilitySource | null;
  note: string | null;
}

export interface AvailabilityLogDto {
  id: string;
  fuelCode: FuelCode;
  previousState: AvailabilityState | null;
  newState: AvailabilityState;
  updateSource: AvailabilitySource;
  note: string | null;
  updatedByName: string | null;
  createdAt: string;
}

export interface OutletAvailabilityResponse {
  outletId: string;
  fuels: FuelAvailabilityItemDto[];
  logs: AvailabilityLogDto[];
}

export interface SaarthiSyncLogDto {
  id: string;
  syncType: SaarthiSyncType;
  eligible: boolean;
  status: SaarthiSyncStatus;
  errorMessage: string | null;
  createdAt: string;
}

export interface OutletSaarthiStatusResponse {
  outletId: string;
  eligible: boolean;
  visible: boolean;
  conditions: EligibilityCondition[];
  publicPreview: SaarthiPublicOutletPayload;
  syncLogs: SaarthiSyncLogDto[];
}

function resolveClientSource(
  ctx: AuthContext,
  requested?: ClientAvailabilitySource,
): AvailabilitySource {
  if (requested) return requested;
  const activeRoles = ctx.memberships.map((m) => m.role);
  if (activeRoles.length > 0 && activeRoles.every((r) => r === "Fuel attendant")) {
    return "attendant_app";
  }
  return "owner_portal";
}

function formatAvailabilityPayload(
  outletFuels: FuelCode[],
  rows: Awaited<ReturnType<typeof listAvailabilityRowsForOutlet>>,
  now = new Date(),
): FuelAvailabilityItemDto[] {
  const byFuel = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    byFuel.set(row.fuelCode, row);
  }

  return outletFuels.map((fuelCode) => {
    const row = byFuel.get(fuelCode);
    if (!row) {
      const f = computeFreshness({ state: "unknown", reportedAt: null, now });
      return {
        fuelCode,
        state: "unknown",
        freshness: f.freshness,
        freshnessLabel: f.label,
        tone: f.tone,
        ageMinutes: f.ageMinutes,
        reportedAt: null,
        updateSource: null,
        note: null,
      };
    }

    const f = computeFreshness({
      state: row.state,
      reportedAt: row.reportedAt,
      now,
    });
    return {
      fuelCode,
      state: row.state,
      freshness: f.freshness,
      freshnessLabel: f.label,
      tone: f.tone,
      ageMinutes: f.ageMinutes,
      reportedAt: row.reportedAt.toISOString(),
      updateSource: row.updateSource,
      note: row.note,
    };
  });
}

export async function getOutletAvailability(
  ctx: AuthContext,
  outletId: string,
): Promise<OutletAvailabilityResponse> {
  const outlet = await findOutletById(outletId);
  assertOutletPermission(ctx, outlet, "outlets:read");

  const [rows, logRows] = await Promise.all([
    listAvailabilityRowsForOutlet(outlet!.id),
    listAvailabilityLogsForOutlet(outlet!.id, 30),
  ]);

  return {
    outletId: outlet!.id,
    fuels: formatAvailabilityPayload(outlet!.fuels as FuelCode[], rows),
    logs: logRows.map(({ log, updatedByName }) => ({
      id: log.id,
      fuelCode: log.fuelCode,
      previousState: log.previousState,
      newState: log.newState,
      updateSource: log.updateSource,
      note: log.note,
      updatedByName,
      createdAt: log.createdAt.toISOString(),
    })),
  };
}

export async function updateOutletAvailability(
  ctx: AuthContext,
  outletId: string,
  input: AvailabilityUpdateInput,
): Promise<OutletAvailabilityResponse> {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "availability:update");

  const configuredFuels = new Set<FuelCode>(outlet!.fuels as FuelCode[]);
  const existingRows = await listAvailabilityRowsForOutlet(outlet!.id);
  const existingByFuel = new Map<FuelCode, (typeof existingRows)[number]>();
  for (const row of existingRows) {
    existingByFuel.set(row.fuelCode, row);
  }

  const updateSource = resolveClientSource(ctx, input.source);
  const now = new Date();
  const updates: Array<{
    fuelCode: FuelCode;
    previousState: AvailabilityState | null;
    newState: AvailabilityState;
    note: string | null;
  }> = [];

  if ("mode" in input && input.mode === "confirm_all") {
    for (const fuelCode of outlet!.fuels as FuelCode[]) {
      const existing = existingByFuel.get(fuelCode);
      if (existing && existing.state !== "unknown") {
        updates.push({
          fuelCode,
          previousState: existing.state,
          newState: existing.state,
          note: "Confirmed unchanged",
        });
      }
    }
    if (updates.length === 0) {
      throw new ValidationError(
        "Set at least one fuel availability state before confirming all unchanged.",
      );
    }
  } else {
    const requestedItems =
      "updates" in input
        ? input.updates
        : [{ fuelCode: input.fuelCode, state: input.state, note: input.note }];

    for (const item of requestedItems) {
      if (!configuredFuels.has(item.fuelCode)) {
        throw new ValidationError(
          `Fuel type "${item.fuelCode}" is not configured on this outlet.`,
        );
      }
      const existing = existingByFuel.get(item.fuelCode);
      updates.push({
        fuelCode: item.fuelCode,
        previousState: existing?.state ?? null,
        newState: item.state,
        note: item.note ?? null,
      });
    }
  }

  await upsertAvailabilityAndLogTx({
    organizationId: org.id,
    outletId: outlet!.id,
    updatedByUserId: ctx.user.id,
    updateSource,
    reportedAt: now,
    updates,
  });

  const [freshRows, fullOrg] = await Promise.all([
    listAvailabilityRowsForOutlet(outlet!.id),
    findOrganizationById(org.id),
  ]);

  const orgForEligibility = fullOrg ?? org;
  const evaluation = await evaluateSaarthiEligibilityForOutlet({
    organization: orgForEligibility,
    outlet: outlet!,
  });

  const publicSnapshot = buildSaarthiPublicOutletPayload({
    outlet: outlet!,
    availabilityRows: freshRows,
    eligible: evaluation.eligible,
    now,
  });

  await insertSaarthiSyncLog({
    organizationId: org.id,
    outletId: outlet!.id,
    syncType: "availability_update",
    eligible: evaluation.eligible,
    payloadSnapshot: publicSnapshot as unknown as Record<string, unknown>,
    status: evaluation.eligible ? "delivered" : "skipped",
  });

  await invalidateSaarthiCache(outlet!.id);

  const logRows = await listAvailabilityLogsForOutlet(outlet!.id, 30);
  return {
    outletId: outlet!.id,
    fuels: formatAvailabilityPayload(outlet!.fuels as FuelCode[], freshRows, now),
    logs: logRows.map(({ log, updatedByName }) => ({
      id: log.id,
      fuelCode: log.fuelCode,
      previousState: log.previousState,
      newState: log.newState,
      updateSource: log.updateSource,
      note: log.note,
      updatedByName,
      createdAt: log.createdAt.toISOString(),
    })),
  };
}

export async function getOutletSaarthiStatus(
  ctx: AuthContext,
  outletId: string,
): Promise<OutletSaarthiStatusResponse> {
  const outlet = await findOutletById(outletId);
  const org = assertOutletPermission(ctx, outlet, "outlets:read");

  const [fullOrg, availabilityRows, syncLogs] = await Promise.all([
    findOrganizationById(org.id),
    listAvailabilityRowsForOutlet(outlet!.id),
    listSaarthiSyncLogsForOutlet(outlet!.id, 20),
  ]);

  if (!fullOrg) {
    throw new NotFoundError("Organization not found.");
  }

  const evaluation = await evaluateSaarthiEligibilityForOutlet({
    organization: fullOrg,
    outlet: outlet!,
  });

  const publicPreview = buildSaarthiPublicOutletPayload({
    outlet: outlet!,
    availabilityRows,
    eligible: evaluation.eligible,
  });

  return {
    outletId: outlet!.id,
    eligible: evaluation.eligible,
    visible: outlet!.saarthiVisibilityEnabled,
    conditions: evaluation.conditions,
    publicPreview,
    syncLogs: syncLogs.map((entry) => ({
      id: entry.id,
      syncType: entry.syncType,
      eligible: entry.eligible,
      status: entry.status,
      errorMessage: entry.errorMessage,
      createdAt: entry.createdAt.toISOString(),
    })),
  };
}
