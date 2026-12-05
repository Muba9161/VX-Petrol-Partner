"use client";

import { useEffect, useState } from "react";

const C = 301.6;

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
    <div style={{ position: "relative", width: 120, height: 120, flex: "none" }} role="img" aria-label={`${verified} of ${total} documents verified`}>
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="60" cy="60" r="48" style={{ fill: "none", stroke: "var(--track)", strokeWidth: 10 }} />
        <circle
          cx="60" cy="60" r="48"
          style={{
            fill: "none", stroke: complete ? "var(--ok)" : "var(--accent)", strokeWidth: 10, strokeLinecap: "round",
            strokeDasharray: C, strokeDashoffset: offset, transition: "stroke-dashoffset 1.4s var(--ease), stroke .6s",
          }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <span className="stack g4" style={{ gap: 4 }}>
          <span style={{ font: "600 28px/1 var(--font-display)", color: "var(--strong)" }}>{verified}/{total}</span>
          <span style={{ fontSize: 12, color: "var(--subtle)" }}>verified</span>
        </span>
      </div>
    </div>
  );
}
