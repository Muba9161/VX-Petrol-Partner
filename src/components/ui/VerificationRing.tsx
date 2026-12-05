"use client";

import { useEffect, useState } from "react";

const R = 48;
const C = 2 * Math.PI * R;

/** 120px ring: r=48, stroke 10. Teal when complete, amber otherwise; animates on mount and change. */
export function VerificationRing({ verified, total }: { verified: number; total: number }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 150);
    return () => clearTimeout(t);
  }, []);
  const complete = total > 0 && verified === total;
  const offset = ready && total > 0 ? C * (1 - verified / total) : C;
  return (
    <div className="relative size-[120px] flex-none" role="img" aria-label={`${verified} of ${total} documents verified`}>
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true" className="-rotate-90">
        <circle cx="60" cy="60" r={R} fill="none" strokeWidth={10} className="stroke-track" />
        <circle
          cx="60" cy="60" r={R} fill="none" strokeWidth={10} strokeLinecap="round" strokeDasharray={C}
          className={`${complete ? "stroke-ok" : "stroke-accent"} [transition:stroke-dashoffset_1.4s_var(--ease),stroke_.6s]`}
          style={{ strokeDashoffset: offset }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <span className="flex flex-col gap-1">
          <span className="figure text-fig-md">{verified}/{total}</span>
          <span className="text-caption text-subtle">verified</span>
        </span>
      </div>
    </div>
  );
}
