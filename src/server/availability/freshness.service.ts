import type { AvailabilityState } from "@/db/schema/enums";

export const FRESH_MAX_MINUTES = 15;
export const REPORTED_EARLIER_MAX_MINUTES = 60;

export type FreshnessBucket = "fresh" | "reported_earlier" | "unconfirmed" | "unknown";
export type FreshnessTone = "ok" | "warn" | "bad" | "unk";

export interface FreshnessResult {
  freshness: FreshnessBucket;
  ageMinutes: number | null;
  label: string;
  tone: FreshnessTone;
}

/**
 * Deterministic server-side availability freshness calculation.
 * Never promotes an "unknown" or unreported fuel to "available".
 */
export function computeFreshness(params: {
  state: AvailabilityState;
  reportedAt: Date | null;
  now?: Date;
}): FreshnessResult {
  const { state, reportedAt, now = new Date() } = params;
  if (state === "unknown" || !reportedAt) {
    return {
      freshness: "unknown",
      ageMinutes: null,
      label: "Unknown availability",
      tone: "unk",
    };
  }

  const diffMs = Math.max(0, now.getTime() - reportedAt.getTime());
  const ageMinutes = Math.floor(diffMs / 60_000);

  if (ageMinutes <= FRESH_MAX_MINUTES) {
    return {
      freshness: "fresh",
      ageMinutes,
      label: "Fresh owner/employee-reported availability",
      tone: "ok",
    };
  }

  if (ageMinutes <= REPORTED_EARLIER_MAX_MINUTES) {
    return {
      freshness: "reported_earlier",
      ageMinutes,
      label: "Reported earlier — may have changed",
      tone: "warn",
    };
  }

  return {
    freshness: "unconfirmed",
    ageMinutes,
    label: "Unconfirmed — stale update; avoid positive stock promise",
    tone: "bad",
  };
}
