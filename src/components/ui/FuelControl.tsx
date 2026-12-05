"use client";

import type { AvailabilityStatus } from "@/types/domain";
import { AVAILABILITY_LABEL, AVAILABILITY_STATUSES, freshness, freshnessShort, type FreshTone } from "@/lib/availability";

const TONE_BG: Record<FreshTone, string> = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", unk: "bg-unk" };

/** Segmented Available / Limited / Unavailable control (aria-pressed buttons). */
export function SegmentedAvailability({ name, value, onPick, big }: {
  name: string; value: AvailabilityStatus | null; onPick: (s: AvailabilityStatus) => void; big?: boolean;
}) {
  return (
    <div role="group" aria-label={`${name} availability`} className={big ? "grid grid-cols-3 gap-2" : "flex flex-wrap gap-1.5"}>
      {AVAILABILITY_STATUSES.map((status) => (
        <button
          key={status}
          type="button"
          className={big ? "big" : "seg"}
          data-state={value === status ? status : undefined}
          aria-pressed={value === status}
          onClick={() => onPick(status)}
        >
          {AVAILABILITY_LABEL[status]}
        </button>
      ))}
    </div>
  );
}

/**
 * Status dot plus freshness text. Colour is never the only signal.
 * `status` prefixes the reported status; `short` uses the attendant wording; `compact` uses the meta size.
 */
export function Freshness({ minutes, status, short, compact }: {
  minutes: number | null; status?: AvailabilityStatus | null; short?: boolean; compact?: boolean;
}) {
  const f = short ? freshnessShort(minutes) : freshness(minutes);
  const text = status && minutes !== null ? `${AVAILABILITY_LABEL[status]} · ${f.text}` : f.text;
  return (
    <span className={`flex items-center gap-2 text-muted ${short || compact ? "text-meta" : "text-control"}`}>
      <span className={`dot ${TONE_BG[f.tone]}`} aria-hidden="true" />
      {text}
    </span>
  );
}
