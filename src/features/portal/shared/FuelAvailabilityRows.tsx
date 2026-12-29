"use client";

import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import { FUEL_NAMES } from "@/data/fuels";
import type { FuelAvailabilityItemDto } from "@/lib/api/availability.api";
import type { AvailabilityStatus, FuelId } from "@/types/domain";

/** One row per fuel: what the server last heard, and the buttons that change it. */
export function FuelAvailabilityRows({
  items,
  busyFuel,
  disabled,
  onPickFuel,
}: {
  items: FuelAvailabilityItemDto[];
  busyFuel?: FuelId | null;
  disabled?: boolean;
  onPickFuel: (fuel: FuelId, status: AvailabilityStatus) => void;
}) {
  return (
    <div className="stack g12">
      {items.map((item) => (
        <div
          key={item.fuelCode}
          className="row"
          style={{ justifyContent: "space-between", gap: "12px 20px", padding: "14px 16px", borderRadius: "var(--r-inner)" }}
        >
          <span className="stack" style={{ gap: 6, minWidth: 0 }}>
            <span style={{ fontWeight: 600, fontSize: 16 }}>
              {FUEL_NAMES[item.fuelCode] ?? item.fuelCode}
            </span>
            <Freshness minutes={item.ageMinutes} />
            {item.note ? <span className="meta">Note: {item.note}</span> : null}
          </span>
          <SegmentedAvailability
            name={FUEL_NAMES[item.fuelCode] ?? item.fuelCode}
            value={item.state === "unknown" ? null : item.state}
            disabled={disabled || busyFuel === item.fuelCode}
            onPick={(status) => onPickFuel(item.fuelCode, status)}
          />
        </div>
      ))}
    </div>
  );
}
