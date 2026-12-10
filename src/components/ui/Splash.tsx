"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

const DEFAULT_KEY = "pp-splash-seen";

/** Liquid-fill splash. Auto-exits at about 2.5s. Skipped for reduced motion and after the first view in a session. */
export function Splash({ tagline, allowSkip, replayKey = 0, onDone, storageKey = DEFAULT_KEY }: { tagline: string; allowSkip?: boolean; replayKey?: number; onDone?: () => void; storageKey?: string }) {
  const [phase, setPhase] = useState<"off" | "in" | "out">("off");

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try { seen = sessionStorage.getItem(storageKey) === "1" && replayKey === 0; } catch { /* ignore */ }
    if (reduced || seen) { onDone?.(); return; }
    const start = setTimeout(() => setPhase("in"), 0);
    const a = setTimeout(() => setPhase("out"), 2500);
    const b = setTimeout(() => { setPhase("off"); try { sessionStorage.setItem(storageKey, "1"); } catch { /* ignore */ } onDone?.(); }, 3100);
    return () => { clearTimeout(start); clearTimeout(a); clearTimeout(b); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replayKey]);

  if (phase === "off") return null;
  const skip = () => { setPhase("off"); onDone?.(); };
  return (
    <div className={`splash${phase === "out" ? " out" : ""}`} role="status" aria-label="Loading Petrol Partner">
      <div className="orb" aria-hidden="true" style={{ width: 340, height: 340, left: "50%", top: "50%", margin: "-170px 0 0 -170px", background: "var(--orb1)", opacity: 0.26 }} />
      <div className="orb" aria-hidden="true" style={{ width: 260, height: 260, left: "45%", top: "50%", background: "var(--orb2)", opacity: 0.2, animationDelay: "-6s" }} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <span className="mark">
          <span className="fill" />
          <Icon name="pump" size={40} className="" />
        </span>
        <span className="word"><span style={{ animationDelay: "0.35s" }}>Petrol</span><span style={{ animationDelay: "0.48s" }}>Partner</span></span>
        <span className="tagline">{tagline}</span>
        <span className="bar" aria-hidden="true"><span /></span>
      </div>
      {allowSkip ? <button type="button" className="skip" onClick={skip}>Skip intro</button> : null}
    </div>
  );
}
