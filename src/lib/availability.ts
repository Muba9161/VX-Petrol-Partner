import type { AvailabilityStatus } from "@/types/domain";

/** Exact labels from the design system, section 14. */
export const AVAILABILITY_LABEL: Record<AvailabilityStatus, string> = {
  available: "Available",
  limited: "Limited",
  unavailable: "Unavailable",
};
export const AVAILABILITY_STATUSES = Object.keys(AVAILABILITY_LABEL) as AvailabilityStatus[];

export type FreshTone = "ok" | "warn" | "bad" | "unk";

/** Full freshness wording: fresh up to 15 minutes, "may have changed" up to an hour, unconfirmed after that. */
export function freshness(minutes: number | null): { text: string; tone: FreshTone } {
  if (minutes === null) return { text: "Unknown · no recent update", tone: "unk" };
  if (minutes <= 15) {
    return { text: (minutes === 0 ? "Updated just now" : `Updated ${minutes} min ago`) + " · fresh", tone: "ok" };
  }
  if (minutes <= 60) return { text: `Reported ${minutes} min ago · may have changed`, tone: "warn" };
  return { text: `Unconfirmed · last report ${minutes} min ago`, tone: "bad" };
}

/** Short wording for the attendant app. */
export function freshnessShort(minutes: number | null): { text: string; tone: FreshTone } {
  if (minutes === null) return { text: "No update yet", tone: "unk" };
  if (minutes === 0) return { text: "Just now", tone: "ok" };
  if (minutes <= 15) return { text: `${minutes} min ago`, tone: "ok" };
  if (minutes <= 60) return { text: `${minutes} min · may have changed`, tone: "warn" };
  return { text: `${minutes} min · unconfirmed`, tone: "bad" };
}
