export type FreshnessTone = "ok" | "warn" | "bad" | "unk";

/**
 * Short freshness wording for the phone (design skill, section 14). Never promotes a missing
 * report to a good state: no report is "No update yet".
 */
export function freshnessShort(minutes: number | null): { text: string; tone: FreshnessTone } {
  if (minutes === null) return { text: "No update yet", tone: "unk" };
  if (minutes === 0) return { text: "Just now", tone: "ok" };
  if (minutes <= 15) return { text: `${minutes} min ago`, tone: "ok" };
  if (minutes <= 60) return { text: `${minutes} min · may have changed`, tone: "warn" };
  return { text: `${minutes} min · unconfirmed`, tone: "bad" };
}
