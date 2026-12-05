"use client";

import { FUEL_NAMES } from "@/data/outlets";
import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { minutesSince } from "@/state/selectors";

/** One row per fuel with the segmented control. Updates are logged against the signed-in owner. */
export function FuelAvailabilityRows() {
  const { state, dispatch, outlet, toast } = useActiveOutlet();
  const avail = state.availability[outlet.id] ?? {};
  return (
    <div className="stack g12">
      {outlet.fuels.map((fuel) => {
        const e = avail[fuel];
        return (
          <div key={fuel} className="row" style={{ justifyContent: "space-between", gap: "12px 20px", padding: "14px 16px", borderRadius: 18 }}>
            <span className="stack" style={{ gap: 6, minWidth: 0 }}>
              <span style={{ fontWeight: 600, fontSize: 16 }}>{FUEL_NAMES[fuel]}</span>
              <Freshness minutes={minutesSince(e, state.clock)} />
            </span>
            <SegmentedAvailability
              name={FUEL_NAMES[fuel]}
              value={e?.status ?? null}
              onPick={(status) => {
                dispatch({ type: "setFuel", outletId: outlet.id, fuel, status, by: "Arjun R." });
                toast(`${FUEL_NAMES[fuel]} set to ${status}`, "Updated just now · visible to your team");
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
