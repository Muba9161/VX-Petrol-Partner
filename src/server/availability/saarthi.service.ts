import crypto from "node:crypto";
import type {
  AvailabilitySource,
  AvailabilityState,
  FuelCode,
  SaarthiSyncType,
} from "@/db/schema/enums";
import { getServerEnv } from "@/server/config/env";
import { NotFoundError, UnauthorizedError } from "@/server/lib/http";
import type { FuelId } from "@/types/domain";
import {
  findOutletWithOrganizationById,
  insertSaarthiSyncLog,
  listAvailabilityRowsForOutlet,
  listAvailabilityRowsForOutlets,
  listEligibleOutletsWithOrganizations,
} from "./availability.repository";
import type { SaarthiOutletsQuery } from "./availability.validation";
import {
  evaluateSaarthiEligibilityForOutlet,
  type EligibilityOrganizationInput,
  type EligibilityOutletInput,
} from "./eligibility.service";
import { computeFreshness, type FreshnessBucket } from "./freshness.service";
import {
  getCachedSaarthiJson,
  invalidateSaarthiCache,
  SAARTHI_CACHE_TTL_SECONDS,
  SAARTHI_PUBLIC_OUTLETS_CACHE_KEY,
  saarthiPublicOutletCacheKey,
  setCachedSaarthiJson,
} from "./saarthi.cache";

export interface SaarthiFuelAvailabilityEntry {
  state: AvailabilityState;
  freshness: FreshnessBucket;
  age_minutes: number | null;
  reported_at: string | null;
  source: AvailabilitySource | null;
  note: string | null;
}

export interface SaarthiPublicOutletPayload {
  outlet_id: string;
  public_name: string;
  brand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  fuel_types: FuelId[];
  facilities: string[];
  operating_hours: string;
  operational_status: "open" | "closed";
  availability_by_fuel: Record<string, SaarthiFuelAvailabilityEntry>;
  saarthi_visibility_eligibility: boolean;
  updated_at: string;
}

export interface AvailabilitySnapshotRow {
  fuelCode: FuelCode;
  state: AvailabilityState;
  updateSource: AvailabilitySource;
  note: string | null;
  reportedAt: Date;
  updatedAt: Date;
}

/**
 * Strictly whitelisted public outlet serializer for Saarthi.
 * Never includes documents, staff, PAN, GSTIN, emails, or mobile numbers.
 */
export function buildSaarthiPublicOutletPayload(params: {
  outlet: EligibilityOutletInput & {
    omcBrand: string;
    fuels: FuelId[];
    facilities: string[];
    updatedAt: Date;
  };
  availabilityRows: AvailabilitySnapshotRow[];
  eligible: boolean;
  now?: Date;
}): SaarthiPublicOutletPayload {
  const { outlet, availabilityRows, eligible, now = new Date() } = params;
  const rowByFuel = new Map<string, AvailabilitySnapshotRow>();
  let latestUpdatedAt = outlet.updatedAt;

  for (const row of availabilityRows) {
    rowByFuel.set(row.fuelCode, row);
    if (row.updatedAt > latestUpdatedAt) {
      latestUpdatedAt = row.updatedAt;
    }
  }

  const availabilityByFuel: Record<string, SaarthiFuelAvailabilityEntry> = {};
  for (const fuel of outlet.fuels) {
    const found = rowByFuel.get(fuel);
    if (!found) {
      const f = computeFreshness({ state: "unknown", reportedAt: null, now });
      availabilityByFuel[fuel] = {
        state: "unknown",
        freshness: f.freshness,
        age_minutes: f.ageMinutes,
        reported_at: null,
        source: null,
        note: null,
      };
    } else {
      const f = computeFreshness({
        state: found.state,
        reportedAt: found.reportedAt,
        now,
      });
      availabilityByFuel[fuel] = {
        state: found.state,
        freshness: f.freshness,
        age_minutes: f.ageMinutes,
        reported_at: found.reportedAt.toISOString(),
        source: found.updateSource,
        note: found.note,
      };
    }
  }

  return {
    outlet_id: outlet.id,
    public_name: outlet.name,
    brand: outlet.omcBrand,
    address: outlet.address,
    city: outlet.city,
    state: outlet.state,
    pincode: outlet.pincode,
    latitude: outlet.latitude,
    longitude: outlet.longitude,
    fuel_types: [...outlet.fuels],
    facilities: [...outlet.facilities],
    operating_hours: outlet.hours,
    operational_status: outlet.isOpen ? "open" : "closed",
    availability_by_fuel: availabilityByFuel,
    saarthi_visibility_eligibility: eligible,
    updated_at: latestUpdatedAt.toISOString(),
  };
}

function refreshCachedFreshness(
  payload: SaarthiPublicOutletPayload,
  now = new Date(),
): SaarthiPublicOutletPayload {
  const refreshedAvailability: Record<string, SaarthiFuelAvailabilityEntry> = {};
  for (const [fuel, entry] of Object.entries(payload.availability_by_fuel)) {
    const f = computeFreshness({
      state: entry.state,
      reportedAt: entry.reported_at ? new Date(entry.reported_at) : null,
      now,
    });
    refreshedAvailability[fuel] = {
      ...entry,
      freshness: f.freshness,
      age_minutes: f.ageMinutes,
    };
  }
  return {
    ...payload,
    availability_by_fuel: refreshedAvailability,
  };
}

export function assertSaarthiApiKey(req: Request): void {
  const { SAARTHI_API_KEY } = getServerEnv();
  const provided = req.headers.get("x-saarthi-api-key") ?? "";

  if (!SAARTHI_API_KEY || !provided) {
    throw new UnauthorizedError("Missing or invalid X-Saarthi-Api-Key header.");
  }

  const expectedBuf = Buffer.from(SAARTHI_API_KEY, "utf8");
  const actualBuf = Buffer.from(provided, "utf8");
  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    throw new UnauthorizedError("Invalid X-Saarthi-Api-Key header.");
  }
}

export async function recordSaarthiSyncForOutlet(params: {
  outletId: string;
  syncType: SaarthiSyncType;
  organization?: EligibilityOrganizationInput;
  outlet?: EligibilityOutletInput & {
    organizationId: string;
    omcBrand: string;
    fuels: FuelId[];
    facilities: string[];
    updatedAt: Date;
  };
}): Promise<{ eligible: boolean; payloadSnapshot: SaarthiPublicOutletPayload | null }> {
  await invalidateSaarthiCache(params.outletId);

  let org = params.organization;
  let outlet = params.outlet;

  if (!org || !outlet) {
    const found = await findOutletWithOrganizationById(params.outletId);
    if (!found) {
      return { eligible: false, payloadSnapshot: null };
    }
    org = found.organization;
    outlet = found.outlet;
  }

  const [evaluation, availabilityRows] = await Promise.all([
    evaluateSaarthiEligibilityForOutlet({ organization: org, outlet }),
    listAvailabilityRowsForOutlet(outlet.id),
  ]);

  const payloadSnapshot = buildSaarthiPublicOutletPayload({
    outlet,
    availabilityRows,
    eligible: evaluation.eligible,
  });

  await insertSaarthiSyncLog({
    organizationId: outlet.organizationId,
    outletId: outlet.id,
    syncType: params.syncType,
    eligible: evaluation.eligible,
    payloadSnapshot: payloadSnapshot as unknown as Record<string, unknown>,
    status: evaluation.eligible ? "delivered" : "skipped",
  });

  return { eligible: evaluation.eligible, payloadSnapshot };
}

interface CachedSaarthiPublicList {
  items: SaarthiPublicOutletPayload[];
  earliestExpiryAt: string | null;
}

interface CachedSaarthiPublicSingle {
  item: SaarthiPublicOutletPayload;
  expiresAt: string | null;
}

function computeBoundedCacheTtl(earliestExpiryMs: number | null, nowMs: number): number | null {
  if (earliestExpiryMs === null) return SAARTHI_CACHE_TTL_SECONDS;
  const remainingSec = Math.floor((earliestExpiryMs - nowMs) / 1000);
  if (remainingSec < 1) return null;
  return Math.min(SAARTHI_CACHE_TTL_SECONDS, remainingSec);
}

export async function getSaarthiPublicOutlets(query: SaarthiOutletsQuery): Promise<{
  outlets: SaarthiPublicOutletPayload[];
  total: number;
  page: number;
  limit: number;
}> {
  const now = new Date();
  const rawCached = await getCachedSaarthiJson<
    CachedSaarthiPublicList | SaarthiPublicOutletPayload[]
  >(SAARTHI_PUBLIC_OUTLETS_CACHE_KEY);

  let allEligible: SaarthiPublicOutletPayload[] | null = null;
  if (rawCached) {
    if (Array.isArray(rawCached)) {
      allEligible = rawCached.map((item) => refreshCachedFreshness(item, now));
    } else if (
      rawCached.earliestExpiryAt &&
      new Date(rawCached.earliestExpiryAt).getTime() <= now.getTime()
    ) {
      await invalidateSaarthiCache();
    } else if (Array.isArray(rawCached.items)) {
      allEligible = rawCached.items.map((item) => refreshCachedFreshness(item, now));
    }
  }

  if (!allEligible) {
    const candidates = await listEligibleOutletsWithOrganizations();
    const outletIds = candidates.map((c) => c.outlet.id);
    const allRows = await listAvailabilityRowsForOutlets(outletIds);

    const rowsByOutlet = new Map<string, AvailabilitySnapshotRow[]>();
    for (const row of allRows) {
      const list = rowsByOutlet.get(row.outletId) ?? [];
      list.push(row);
      rowsByOutlet.set(row.outletId, list);
    }

    let earliestExpiryMs: number | null = null;
    const evaluated = await Promise.all(
      candidates.map(async ({ outlet, organization }) => {
        const res = await evaluateSaarthiEligibilityForOutlet({ organization, outlet });
        if (!res.eligible) return null;
        if (res.subscriptionExpiresAt) {
          const expMs = res.subscriptionExpiresAt.getTime();
          if (earliestExpiryMs === null || expMs < earliestExpiryMs) {
            earliestExpiryMs = expMs;
          }
        }
        return buildSaarthiPublicOutletPayload({
          outlet,
          availabilityRows: rowsByOutlet.get(outlet.id) ?? [],
          eligible: true,
          now,
        });
      }),
    );

    allEligible = evaluated.filter((item): item is SaarthiPublicOutletPayload => item !== null);
    const ttl = computeBoundedCacheTtl(earliestExpiryMs, now.getTime());
    if (ttl !== null) {
      await setCachedSaarthiJson<CachedSaarthiPublicList>(
        SAARTHI_PUBLIC_OUTLETS_CACHE_KEY,
        {
          items: allEligible,
          earliestExpiryAt: earliestExpiryMs !== null ? new Date(earliestExpiryMs).toISOString() : null,
        },
        ttl,
      );
    }
  }

  let filtered = allEligible.filter((item) => item.saarthi_visibility_eligibility === true);
  if (query.city) {
    const cityLower = query.city.toLowerCase();
    filtered = filtered.filter((item) => item.city.toLowerCase() === cityLower);
  }
  if (query.state) {
    const stateLower = query.state.toLowerCase();
    filtered = filtered.filter((item) => item.state.toLowerCase() === stateLower);
  }
  if (query.fuel) {
    const fuelTarget = query.fuel;
    filtered = filtered.filter((item) => item.fuel_types.includes(fuelTarget));
  }

  const total = filtered.length;
  const start = (query.page - 1) * query.limit;
  const paged = filtered.slice(start, start + query.limit);

  return {
    outlets: paged,
    total,
    page: query.page,
    limit: query.limit,
  };
}

export async function getSaarthiPublicOutletById(
  outletId: string,
): Promise<SaarthiPublicOutletPayload> {
  const now = new Date();
  const cacheKey = saarthiPublicOutletCacheKey(outletId);
  const rawCached = await getCachedSaarthiJson<
    CachedSaarthiPublicSingle | SaarthiPublicOutletPayload
  >(cacheKey);

  if (rawCached) {
    if ("item" in rawCached) {
      if (rawCached.expiresAt && new Date(rawCached.expiresAt).getTime() <= now.getTime()) {
        await invalidateSaarthiCache(outletId);
      } else if (rawCached.item.saarthi_visibility_eligibility) {
        return refreshCachedFreshness(rawCached.item, now);
      }
    } else if (rawCached.saarthi_visibility_eligibility) {
      return refreshCachedFreshness(rawCached, now);
    }
  }

  const found = await findOutletWithOrganizationById(outletId);
  if (!found) {
    throw new NotFoundError("Outlet is not available on Saarthi.");
  }

  const evaluation = await evaluateSaarthiEligibilityForOutlet({
    organization: found.organization,
    outlet: found.outlet,
  });

  if (!evaluation.eligible) {
    throw new NotFoundError("Outlet is not available on Saarthi.");
  }

  const rows = await listAvailabilityRowsForOutlet(found.outlet.id);
  const payload = buildSaarthiPublicOutletPayload({
    outlet: found.outlet,
    availabilityRows: rows,
    eligible: true,
    now,
  });

  const expiryMs = evaluation.subscriptionExpiresAt
    ? evaluation.subscriptionExpiresAt.getTime()
    : null;
  const ttl = computeBoundedCacheTtl(expiryMs, now.getTime());
  if (ttl !== null) {
    await setCachedSaarthiJson<CachedSaarthiPublicSingle>(
      cacheKey,
      {
        item: payload,
        expiresAt: expiryMs !== null ? new Date(expiryMs).toISOString() : null,
      },
      ttl,
    );
  }
  return payload;
}
