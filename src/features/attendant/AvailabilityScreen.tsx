"use client";

import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/States";
import { FUEL_NAMES } from "@/data/outlets";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { useApp } from "@/state/AppStore";
import { minutesSince } from "@/state/selectors";

const OUTLET = "city";

export default function AvailabilityScreen() {
  const { state, dispatch, toast } = useApp();
  const loading = useSimulatedLoad(450);
  const outlet = state.outlets.find((o) => o.id === OUTLET)!;
  const avail = state.availability[OUTLET] ?? {};
  return (
    <>
      <div className="rise stack g6" style={{ animationDelay: ".06s" }}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.025em", fontWeight: 600 }}>Fuel availability</h1>
        <p className="lead" style={{ fontSize: 14 }}>Tap what you see at the pump. Shared with Saarthi when this outlet is live.</p>
      </div>
      {loading ? <Skeleton rows={3} height={116} /> : (
        <>
          {outlet.fuels.map((fuel, i) => (
            <section key={fuel} className="glass rise" aria-label={FUEL_NAMES[fuel]} style={{ display: "flex", flexDirection: "column", gap: 12, padding: "14px 14px 14px 16px", borderRadius: 22, animationDelay: `${0.12 + i * 0.06}s` }}>
              <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <span style={{ font: "600 20px/1 var(--font-display)", letterSpacing: "-.01em", color: "var(--strong)" }}>{FUEL_NAMES[fuel]}</span>
                <Freshness short minutes={minutesSince(avail[fuel], state.clock)} />
              </div>
              <SegmentedAvailability big name={FUEL_NAMES[fuel]} value={avail[fuel]?.status ?? null} onPick={(status) => {
                dispatch({ type: "setFuel", outletId: OUTLET, fuel, status, by: "Vikram J." });
                toast(`${FUEL_NAMES[fuel]} set to ${status}`, "Saved just now · visible to your manager");
              }} />
            </section>
          ))}
          <button type="button" className="cta rise" style={{ animationDelay: ".3s" }} onClick={() => { dispatch({ type: "confirmAll", outletId: OUTLET, by: "Vikram J." }); toast("All known fuels confirmed", "Saved just now · visible to your manager"); }}>
            <Icon name="check" size={18} />Nothing changed — confirm all
          </button>
        </>
      )}
    </>
  );
}
