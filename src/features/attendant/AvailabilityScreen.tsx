"use client";

import { Freshness, SegmentedAvailability } from "@/components/ui/FuelControl";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, Skeleton } from "@/components/ui/States";
import { FUEL_NAMES } from "@/data/outlets";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { minutesSince } from "@/state/selectors";

export default function AvailabilityScreen() {
  const { state, dispatch, hasOutlet, outlet, toast } = useActiveOutlet();
  const loading = useSimulatedLoad(250);
  const avail = hasOutlet ? (state.availability[outlet.id] ?? {}) : {};
  const actorName = state.authUser?.name ?? "Staff";

  return (
    <>
      <div className="rise stack g6" style={{ animationDelay: ".06s" }}>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.025em", fontWeight: 600 }}>
          Fuel availability
        </h1>
        <p className="lead" style={{ fontSize: 14 }}>
          {hasOutlet
            ? `${outlet.label} · tap what you see at the pump. Shared with Saarthi when this outlet is live.`
            : "Ask your outlet owner to assign you to an outlet."}
        </p>
      </div>
      {!hasOutlet ? (
        <EmptyState icon="pump" kicker="No outlet" text="No outlet is assigned to your account yet." />
      ) : loading ? (
        <Skeleton rows={3} height={116} />
      ) : (
        <>
          {outlet.fuels.map((fuel, i) => (
            <section
              key={fuel}
              className="glass rise"
              aria-label={FUEL_NAMES[fuel]}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                padding: "14px 14px 14px 16px",
                borderRadius: 22,
                animationDelay: `${0.12 + i * 0.06}s`,
              }}
            >
              <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <span style={{ font: "600 20px/1 var(--font-display)", letterSpacing: "-.01em", color: "var(--strong)" }}>
                  {FUEL_NAMES[fuel]}
                </span>
                <Freshness short minutes={minutesSince(avail[fuel], state.clock)} />
              </div>
              <SegmentedAvailability
                big
                name={FUEL_NAMES[fuel]}
                value={avail[fuel]?.status ?? null}
                onPick={(status) => {
                  dispatch({ type: "setFuel", outletId: outlet.id, fuel, status, by: actorName });
                  toast(`${FUEL_NAMES[fuel]} set to ${status}`, "Saved just now · visible to your manager");
                }}
              />
            </section>
          ))}
          <button
            type="button"
            className="cta rise"
            style={{ animationDelay: ".3s" }}
            onClick={() => {
              dispatch({ type: "confirmAll", outletId: outlet.id, by: actorName });
              toast("All known fuels confirmed", "Saved just now · visible to your manager");
            }}
          >
            <Icon name="check" size={18} />
            Nothing changed — confirm all
          </button>
        </>
      )}
    </>
  );
}
