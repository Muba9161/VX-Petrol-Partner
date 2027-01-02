"use client";

import { useState, type ReactNode } from "react";
import { Chip } from "@/components/ui/Chip";
import { Stepper } from "@/components/ui/Stepper";
import { Switch } from "@/components/ui/Switch";
import { FOUNDING_DISCOUNT_PAISE, PRICE_PER_OUTLET_PAISE, inr, monthlyTotalPaise } from "@/lib/format";

/** Monthly plan estimator. Used on the website pricing section and in portal billing. */
export function PlanCalculator({
  initialOutlets = 1,
  minOutlets = 1,
  initialFounding = true,
  lockedFounding = false,
  autoCouponCode = null,
  cta,
  onChangePlan,
}: {
  initialOutlets?: number;
  /** Lowest selectable outlet count, e.g. the outlets an owner already has. */
  minOutlets?: number;
  initialFounding?: boolean;
  /** When true, hides the manual Founding toggle and uses server-determined eligibility. */
  lockedFounding?: boolean;
  autoCouponCode?: string | null;
  cta?: ReactNode | ((selection: { outlets: number; founding: boolean }) => ReactNode);
  onChangePlan?: (selection: { outlets: number; founding: boolean }) => void;
}) {
  const floor = Math.max(1, minOutlets);
  const [outlets, setOutlets] = useState(Math.max(floor, initialOutlets));
  const [foundingState, setFoundingState] = useState(initialFounding);
  const founding = lockedFounding ? initialFounding : foundingState;
  const extra = Math.max(0, outlets - 1);
  const total = monthlyTotalPaise(outlets, founding);
  const savingPaise = PRICE_PER_OUTLET_PAISE - FOUNDING_DISCOUNT_PAISE;

  const handleOutlets = (next: number) => {
    const clamped = Math.max(floor, next);
    setOutlets(clamped);
    onChangePlan?.({ outlets: clamped, founding });
  };

  const handleFounding = (next: boolean) => {
    setFoundingState(next);
    onChangePlan?.({ outlets, founding: next });
  };

  return (
    <div className="glass2 stack g16" style={{ borderRadius: "var(--r-tile)", padding: 24 }}>
      <span className="kicker">Estimate your monthly plan</span>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="stack" style={{ gap: 3 }}>
          <span style={{ fontWeight: 600 }}>Outlets</span>
          <span className="meta">Physical stations you manage</span>
        </span>
        <Stepper
          value={outlets}
          min={floor}
          onChange={handleOutlets}
          labelMinus="Remove an outlet"
          labelPlus="Add an outlet"
        />
      </div>
      {lockedFounding ? (
        founding && autoCouponCode ? (
          <div>
            <Chip tone="t" dot>
              Coupon {autoCouponCode} applied · −{inr(savingPaise)}
            </Chip>
          </div>
        ) : null
      ) : (
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="stack" style={{ gap: 3 }}>
            <span style={{ fontWeight: 600 }}>Founding offer</span>
            <span className="meta">Applies to your first outlet</span>
          </span>
          <Switch on={founding} onChange={handleFounding} label="Apply founding offer" />
        </div>
      )}
      <div className="stack g10" style={{ fontSize: 14.5 }}>
        <div className="wrap" style={{ justifyContent: "space-between", gap: 8 }}>
          <span>First outlet</span>
          <span>
            {founding ? (
              <s style={{ color: "var(--subtle)", marginRight: 8 }}>
                {inr(PRICE_PER_OUTLET_PAISE)}
              </s>
            ) : null}
            {inr(founding ? FOUNDING_DISCOUNT_PAISE : PRICE_PER_OUTLET_PAISE)}
          </span>
        </div>
        {extra > 0 ? (
          <div className="wrap" style={{ justifyContent: "space-between", gap: 8 }}>
            <span>Additional outlets × {extra}</span>
            <span>{inr(extra * PRICE_PER_OUTLET_PAISE)}</span>
          </div>
        ) : null}
      </div>
      <div
        className="wrap"
        style={{
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: 8,
          paddingTop: 14,
          borderTop: "1px solid var(--line)",
        }}
      >
        <span style={{ fontWeight: 600 }}>Monthly total</span>
        <span>
          <span
            aria-live="polite"
            style={{ font: "600 34px/1 var(--font-display)", letterSpacing: "-.03em", color: "var(--strong)" }}
          >
            {inr(total)}
          </span>
          <span className="meta" style={{ marginLeft: 8 }}>
            + GST
          </span>
        </span>
      </div>
      <p className="meta" style={{ margin: 0 }}>
        {founding
          ? "Founding 100: 50% off your first outlet for 12 consecutive months. Additional outlets are charged at the standard rate."
          : "Standard rate for every outlet. GST is shown before you pay."}
      </p>
      {typeof cta === "function" ? cta({ outlets, founding }) : cta}
    </div>
  );
}
