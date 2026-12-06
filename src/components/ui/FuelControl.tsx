"use client";

import type { AvailabilityStatus } from "@/types/domain";
import { freshness, freshnessShort, TONE_VAR } from "@/lib/format";

export const AVAIL_OPTIONS: { key: AvailabilityStatus; label: string }[] = [
  { key: "available", label: "Available" },
  { key: "limited", label: "Limited" },
  { key: "unavailable", label: "Unavailable" },
];

/** Segmented Available / Limited / Unavailable control (aria-pressed buttons). */
export function SegmentedAvailability({
  name,
  value,
  onPick,
  big,
  disabled,
}: {
  name: string;
  value: AvailabilityStatus | null;
  onPick: (s: AvailabilityStatus) => void;
  big?: boolean;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={`${name} availability`}
      style={big ? { display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 } : { display: "flex", flexWrap: "wrap", gap: 6 }}
    >
      {AVAIL_OPTIONS.map((o) => (
        <button
          key={o.key}
          type="button"
          className={big ? "big" : "seg"}
          data-state={value === o.key ? o.key : undefined}
          aria-pressed={value === o.key}
          disabled={disabled}
          onClick={() => onPick(o.key)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Status dot plus freshness text. Colour is never the only signal. */
export function Freshness({ minutes, short }: { minutes: number | null; short?: boolean }) {
  const f = short ? freshnessShort(minutes) : freshness(minutes);
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: short ? 12.5 : 13, color: "var(--muted)" }}>
      <span className="dot" style={{ background: TONE_VAR[f.tone] }} aria-hidden="true" />
      {f.text}
    </span>
  );
}
