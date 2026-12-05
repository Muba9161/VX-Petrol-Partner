"use client";

import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import { FUEL_NAMES } from "@/data/outlets";
import { OWNER } from "@/data/session";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { AVAILABILITY_LABEL } from "@/lib/availability";
import { minutesSince } from "@/state/selectors";

/** One row per fuel with the segmented control. Updates are logged against the signed-in owner. */
export function FuelAvailabilityRows() {
  const { state, dispatch, outlet, toast } = useActiveOutlet();
  const avail = state.availability[outlet.id] ?? {};
  return (
    <div className="flex flex-col gap-3">
      {outlet.fuels.map((fuel) => {
        const e = avail[fuel];
        return (
          <div key={fuel} className="row justify-between gap-x-5 gap-y-3 rounded-float px-4 py-3.5">
            <span className="flex min-w-0 flex-col gap-1.5">
              <span className="text-lead-sm font-semibold">{FUEL_NAMES[fuel]}</span>
              <Freshness minutes={minutesSince(e, state.clock)} />
            </span>
            <SegmentedAvailability
              name={FUEL_NAMES[fuel]}
              value={e?.status ?? null}
              onPick={(status) => {
                dispatch({ type: "setFuel", outletId: outlet.id, fuel, status, by: OWNER.name });
                toast(`${FUEL_NAMES[fuel]} set to ${AVAILABILITY_LABEL[status].toLowerCase()}`, "Updated just now · visible to your team");
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
