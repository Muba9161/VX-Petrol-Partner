"use client";

import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import { FUEL_NAMES } from "@/data/outlets";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import type { FuelAvailabilityItemDto } from "@/lib/api/availability.api";
import { minutesSince } from "@/state/selectors";
import type { AvailabilityStatus, FuelId } from "@/types/domain";

/** One row per fuel with the segmented control backed by live server availability when provided. */
export function FuelAvailabilityRows({
  items,
  busyFuel,
  disabled,
  onPickFuel,
}: {
  items?: FuelAvailabilityItemDto[];
  busyFuel?: FuelId | null;
  disabled?: boolean;
  onPickFuel?: (fuel: FuelId, status: AvailabilityStatus) => void;
}) {
  const { state, dispatch, outlet, toast } = useActiveOutlet();
  const avail = state.availability[outlet.id] ?? {};

  if (items) {
    return (
      <div className="stack g12">
        {items.map((item) => (
          <div
            key={item.fuelCode}
            className="row"
            style={{ justifyContent: "space-between", gap: "12px 20px", padding: "14px 16px", borderRadius: 18 }}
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
              onPick={(status) => onPickFuel?.(item.fuelCode, status)}
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="stack g12">
      {outlet.fuels.map((fuel) => {
        const e = avail[fuel];
        return (
          <div
            key={fuel}
            className="row"
            style={{ justifyContent: "space-between", gap: "12px 20px", padding: "14px 16px", borderRadius: 18 }}
          >
            <span className="stack" style={{ gap: 6, minWidth: 0 }}>
              <span style={{ fontWeight: 600, fontSize: 16 }}>{FUEL_NAMES[fuel]}</span>
              <Freshness minutes={minutesSince(e, state.clock)} />
            </span>
            <SegmentedAvailability
              name={FUEL_NAMES[fuel]}
              value={e?.status ?? null}
              disabled={disabled}
              onPick={(status) => {
                if (onPickFuel) {
                  onPickFuel(fuel, status);
                  return;
                }
                dispatch({
                  type: "setFuel",
                  outletId: outlet.id,
                  fuel,
                  status,
                  by: state.authUser?.name ?? "Owner",
                });
                toast(`${FUEL_NAMES[fuel]} set to ${status}`, "Updated just now · visible to your team");
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
