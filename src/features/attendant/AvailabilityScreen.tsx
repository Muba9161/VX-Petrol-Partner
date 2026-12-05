"use client";

import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/States";
import { FUEL_NAMES } from "@/data/outlets";
import { ATTENDANT } from "@/data/session";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { AVAILABILITY_LABEL } from "@/lib/availability";
import { useApp } from "@/state/AppStore";
import { minutesSince } from "@/state/selectors";
import { ScreenTitle } from "./ScreenTitle";

const SAVED = "Saved just now · visible to your manager";
/** Entrance stagger for the fuel cards (design system: siblings 0.06s apart). */
const DELAYS = ["[animation-delay:.12s]", "[animation-delay:.18s]", "[animation-delay:.24s]"];

export function AvailabilityScreen() {
  const { state, dispatch, toast } = useApp();
  const loading = useSimulatedLoad("attendant-availability", 450);
  const outletId = ATTENDANT.outletId;
  const outlet = state.outlets.find((o) => o.id === outletId);
  const avail = state.availability[outletId] ?? {};

  return (
    <>
      <ScreenTitle className="[animation-delay:.06s]" title="Fuel availability" lead="Tap what you see at the pump. Shared with Saarthi when this outlet is live." />
      {loading || !outlet ? <Skeleton rows={3} height={116} /> : (
        <>
          {outlet.fuels.map((fuel, i) => (
            <section key={fuel} className={`glass rise flex flex-col gap-3 rounded-inner py-3.5 pr-3.5 pl-4 ${DELAYS[i] ?? ""}`} aria-label={FUEL_NAMES[fuel]}>
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="figure text-fig-sm tracking-[-.01em]">{FUEL_NAMES[fuel]}</span>
                <Freshness short minutes={minutesSince(avail[fuel], state.clock)} />
              </div>
              <SegmentedAvailability
                big
                name={FUEL_NAMES[fuel]}
                value={avail[fuel]?.status ?? null}
                onPick={(status) => {
                  dispatch({ type: "setFuel", outletId, fuel, status, by: ATTENDANT.name });
                  toast(`${FUEL_NAMES[fuel]} set to ${AVAILABILITY_LABEL[status].toLowerCase()}`, SAVED);
                }}
              />
            </section>
          ))}
          <button
            type="button"
            className="cta rise [animation-delay:.3s]"
            onClick={() => { dispatch({ type: "confirmAll", outletId, by: ATTENDANT.name }); toast("All known fuels confirmed", SAVED); }}
          >
            <Icon name="check" size={18} />Nothing changed — confirm all
          </button>
        </>
      )}
    </>
  );
}
