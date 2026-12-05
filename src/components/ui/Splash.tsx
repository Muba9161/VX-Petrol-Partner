"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

const DEFAULT_KEY = "pp-splash-seen";

/** Liquid-fill splash. Auto-exits at about 2.5s. Skipped for reduced motion and after the first view in a session. */
export function Splash({ tagline, allowSkip, replayKey = 0, storageKey = DEFAULT_KEY }: {
  tagline: string; allowSkip?: boolean; replayKey?: number; storageKey?: string;
}) {
  const [phase, setPhase] = useState<"off" | "in" | "out">("off");

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try { seen = sessionStorage.getItem(storageKey) === "1" && replayKey === 0; } catch { /* storage unavailable: show it */ }
    if (reduced || seen) return;
    setPhase("in");
    const a = setTimeout(() => setPhase("out"), 2500);
    const b = setTimeout(() => {
      setPhase("off");
      try { sessionStorage.setItem(storageKey, "1"); } catch { /* storage unavailable */ }
    }, 3100);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [replayKey, storageKey]);

  if (phase === "off") return null;
  return (
    <div className={`splash${phase === "out" ? " out" : ""}`} role="status" aria-label="Loading Petrol Partner">
      <div className="orb left-1/2 top-1/2 -ml-[170px] -mt-[170px] size-[340px] bg-orb1 opacity-[.26]" aria-hidden="true" />
      <div className="orb left-[45%] top-1/2 size-[260px] bg-orb2 opacity-20 [animation-delay:-6s]" aria-hidden="true" />
      <div className="relative flex flex-col items-center gap-4.5">
        <span className="mark">
          <span className="fill" />
          <Icon name="pump" size={40} />
        </span>
        <span className="word"><span className="[animation-delay:.35s]">Petrol</span><span className="[animation-delay:.48s]">Partner</span></span>
        <span className="tagline">{tagline}</span>
        <span className="bar" aria-hidden="true"><span /></span>
      </div>
      {allowSkip ? <button type="button" className="skip" onClick={() => setPhase("off")}>Skip intro</button> : null}
    </div>
  );
}
