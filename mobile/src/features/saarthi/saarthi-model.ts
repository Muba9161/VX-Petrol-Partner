import type { ChipTone } from "@/components/ui/Chip";
import { STATE_LABEL } from "@/features/attendant/availability-model";
import type { AvailabilityState } from "@/features/attendant/schemas";
import { FUEL_NAMES, type FuelCode } from "@/features/outlets/fuels";
import { formatDate, formatTime } from "@/lib/format";
import type { SaarthiPreview, SaarthiStatus, SyncStatus, SyncType } from "./schemas";

/** What Saarthi receives and what it never does, as on the web page. */
export const SHARED_WITH_SAARTHI = ["Location", "Fuel types", "Opening hours", "Time-stamped availability"] as const;
export const NEVER_SHARED = ["Documents", "Staff records", "PAN or KYC"] as const;

export const SYNC_STATUS: Record<SyncStatus, { label: string; tone: ChipTone }> = {
  delivered: { label: "Delivered", tone: "success" },
  queued: { label: "Queued", tone: "neutral" },
  failed: { label: "Failed", tone: "error" },
  skipped: { label: "Skipped", tone: "neutral" },
};

const SYNC_TYPE: Record<SyncType, string> = {
  eligibility_change: "Eligibility change",
  availability_update: "Availability update",
  profile_update: "Profile update",
  outbound_push: "Outbound push",
};

export function syncTitle(log: { syncType: SyncType; eligible: boolean }): string {
  return `${SYNC_TYPE[log.syncType]} · ${log.eligible ? "Eligible public payload" : "Not eligible (withheld)"}`;
}

/** "16 December 2026 · 2:05 pm". */
export function syncTime(createdAt: string): string {
  const at = new Date(createdAt);
  return `${formatDate(at)} · ${formatTime(at)}`;
}

/** The line under "Live on Saarthi" or "Not visible yet". */
export function statusLead(status: SaarthiStatus, outletLabel: string): string {
  if (status.eligible) {
    return "All six conditions are met. Approved public outlet records are served to Saarthi.";
  }
  const left = status.conditions.filter((c) => !c.ok).length;
  return `${left} ${left === 1 ? "condition" : "conditions"} left before ${outletLabel} is shared with Saarthi.`;
}

/** The location condition is the one fixed on the Outlets screen, by adding coordinates. */
export function needsCoordinates(status: SaarthiStatus): boolean {
  return status.conditions.some((c) => c.key === "location_verified" && !c.ok);
}

export interface PreviewFuel {
  fuelCode: FuelCode;
  name: string;
  /** Never "Available" unless the last report said so; no report is "Unknown". */
  stateLabel: string;
  minutes: number | null;
}

export function previewFuels(preview: SaarthiPreview): PreviewFuel[] {
  return preview.fuel_types.map((fuelCode) => {
    const entry = preview.availability_by_fuel[fuelCode];
    const state: AvailabilityState = entry?.state ?? "unknown";
    return {
      fuelCode,
      name: FUEL_NAMES[fuelCode],
      stateLabel: STATE_LABEL[state],
      minutes: entry?.age_minutes ?? null,
    };
  });
}

export function previewMeta(preview: SaarthiPreview): string {
  return `${preview.operating_hours} · ${preview.operational_status === "open" ? "Open" : "Closed"}`;
}
