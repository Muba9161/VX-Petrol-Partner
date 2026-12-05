"use client";

import { useState, type ReactNode } from "react";
import { Stepper } from "@/components/ui/Stepper";
import { Switch } from "@/components/ui/Switch";
import { inr } from "@/lib/format";
import { FOUNDING_PRICE_PAISE, PRICE_PER_OUTLET_PAISE, monthlyTotalPaise } from "@/lib/pricing";

/** Monthly plan estimator. Used on the website pricing section and in portal billing. */
export function PlanCalculator({ initialOutlets = 1, cta }: { initialOutlets?: number; cta?: ReactNode }) {
  const [outlets, setOutlets] = useState(initialOutlets);
  const [founding, setFounding] = useState(true);
  const extra = Math.max(0, outlets - 1);
  const total = monthlyTotalPaise(outlets, founding);

  return (
    <div className="glass2 flex flex-col gap-4 rounded-card p-6">
      <span className="kicker">Estimate your monthly plan</span>
      <div className="row justify-between">
        <span className="flex flex-col gap-[3px]">
          <span className="font-semibold">Outlets</span>
          <span className="meta">Physical stations you manage</span>
        </span>
        <Stepper value={outlets} onChange={setOutlets} labelMinus="Remove an outlet" labelPlus="Add an outlet" />
      </div>
      <div className="row justify-between">
        <span className="flex flex-col gap-[3px]">
          <span className="font-semibold">Founding offer</span>
          <span className="meta">Applies to your first outlet</span>
        </span>
        <Switch on={founding} onChange={setFounding} label="Apply founding offer" />
      </div>
      <div className="flex flex-col gap-2.5 text-row">
        <div className="flex flex-wrap justify-between gap-2">
          <span>First outlet</span>
          <span>
            {founding ? <s className="mr-2 text-subtle">{inr(PRICE_PER_OUTLET_PAISE)}</s> : null}
            {inr(founding ? FOUNDING_PRICE_PAISE : PRICE_PER_OUTLET_PAISE)}
          </span>
        </div>
        {extra > 0 ? (
          <div className="flex flex-wrap justify-between gap-2">
            <span>Additional outlets × {extra}</span>
            <span>{inr(extra * PRICE_PER_OUTLET_PAISE)}</span>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-3.5">
        <span className="font-semibold">Monthly total</span>
        <span>
          <span aria-live="polite" className="figure text-fig-lg tracking-display">{inr(total)}</span>
          <span className="meta ml-2">+ GST</span>
        </span>
      </div>
      <p className="meta">
        {founding
          ? "Founding 100: 50% off your first outlet for 12 consecutive months. Additional outlets are charged at the standard rate."
          : "Standard rate for every outlet. GST is shown before you pay."}
      </p>
      {cta}
    </div>
  );
}
