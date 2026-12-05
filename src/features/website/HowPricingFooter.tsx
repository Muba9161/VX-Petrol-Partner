"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { PlanCalculator } from "@/components/domain/PlanCalculator";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { PRICE_PER_OUTLET_PAISE, inr } from "@/lib/format";

const STEPS = [
  { n: "01", title: "Register and add outlets", text: "Create your owner account, add your business entity and each outlet with its address and location." },
  { n: "02", title: "Upload and get verified", text: "Follow a checklist made for your business and track every document from upload to approval." },
  { n: "03", title: "Run it and go live", text: "Invite staff, keep availability current and switch on your Saarthi listing once you are eligible." },
];

export function HowItWorks() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    if (reduced || pinned) return;
    const id = setInterval(() => setActive((a) => (a + 1) % STEPS.length), 1400);
    return () => clearInterval(id);
  }, [reduced, pinned]);
  return (
    <section id="how" style={{ padding: "80px 0 40px", scrollMarginTop: 110 }}>
      <div className="stack g10" style={{ marginBottom: 36 }}>
        <span className="kicker">How it works</span>
        <h2 style={{ margin: 0, fontSize: "clamp(32px, 4vw, 52px)", lineHeight: 1.05, letterSpacing: "-.03em", fontWeight: 600 }}>From registration to live, in three steps.</h2>
      </div>
      <div style={{ position: "relative" }}>
        <div className="track" aria-hidden="true" style={{ position: "absolute", top: 28, left: 24, right: 24, height: 2, background: "var(--track)" }}>
          <div style={{ height: "100%", width: `${(active / (STEPS.length - 1)) * 100}%`, background: "var(--accent)", transition: "width .8s var(--ease)" }} />
        </div>
        <ol className="steps" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {STEPS.map((s, i) => (
            <li key={s.n}>
              <button type="button" className="stepbtn" aria-pressed={i <= active} onClick={() => { setPinned(true); setActive(i); }}>
                <span className="num">{s.n}</span>
                <span style={{ font: "600 22px/1.2 var(--font-display)", color: "var(--strong)", letterSpacing: "-.015em" }}>{s.title}</span>
                <span className="lead" style={{ fontSize: 15.5 }}>{s.text}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Pricing({ onSignup }: { onSignup: () => void }) {
  return (
    <section id="pricing" style={{ padding: "80px 0 40px", scrollMarginTop: 110 }}>
      <div className="glass wrap" style={{ borderRadius: 34, padding: "clamp(22px, 3vw, 40px)", gap: 36, alignItems: "stretch" }}>
        <div className="stack g20" style={{ flex: "1 1 340px" }}>
          <span className="kicker">Pricing</span>
          <h2 style={{ margin: 0, fontSize: "clamp(30px, 3.6vw, 46px)", lineHeight: 1.08, letterSpacing: "-.03em", fontWeight: 600 }}>One simple price per outlet.</h2>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
            <span style={{ font: "600 clamp(52px, 7vw, 76px)/1 var(--font-display)", letterSpacing: "-.04em", color: "var(--strong)" }}>{inr(PRICE_PER_OUTLET_PAISE)}</span>
            <span style={{ color: "var(--muted)", fontSize: 16 }}>per outlet / month</span>
          </div>
          <p className="lead" style={{ maxWidth: 440 }}>Plus GST, always shown before you pay. Every additional outlet is billed at the same standard rate.</p>
          <div className="stack g8" style={{ padding: 20, borderRadius: 22, background: "var(--a-bg)", border: "1px solid var(--a-b)" }}>
            <span className="kicker" style={{ color: "var(--a-text)" }}>Founding 100</span>
            <span style={{ font: "600 20px/1.3 var(--font-display)", color: "var(--strong)" }}>50% off your first outlet for 12 consecutive months.</span>
            <span className="meta" style={{ color: "var(--muted)" }}>For the first 100 eligible owner accounts. One founding place per owner.</span>
          </div>
        </div>
        <div style={{ flex: "1 1 380px" }}>
          <PlanCalculator initialOutlets={2} cta={<Button variant="primary" onClick={onSignup}>Join the founding 100</Button>} />
        </div>
      </div>
    </section>
  );
}

export function CtaBand({ onSignup }: { onSignup: () => void }) {
  return (
    <section style={{ padding: "40px 0 88px" }}>
      <div className="glass" style={{ position: "relative", overflow: "hidden", borderRadius: 34, padding: "clamp(28px, 5vw, 64px)", display: "flex", flexDirection: "column", gap: 20 }}>
        <div className="orb" aria-hidden="true" style={{ width: 420, height: 420, right: -120, top: -160, background: "var(--orb1)", opacity: 0.22 }} />
        <h2 style={{ position: "relative", margin: 0, fontSize: "clamp(32px, 4.4vw, 58px)", lineHeight: 1.04, letterSpacing: "-.035em", fontWeight: 600, maxWidth: 760 }}>Bring your first outlet online.</h2>
        <p className="lead" style={{ position: "relative", maxWidth: 560, fontSize: 17 }}>Register, add your outlets and start your document checklist. A reviewer guides anything that needs a closer look.</p>
        <div className="wrap g12" style={{ position: "relative" }}>
          <Button variant="primary" onClick={onSignup}>Join the founding 100</Button>
          <ButtonLink href="/portal">See the owner portal</ButtonLink>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({ onReplay }: { onReplay: () => void }) {
  return (
    <footer className="wrap" style={{ justifyContent: "space-between", gap: "8px 24px", padding: "24px 0 40px", borderTop: "1px solid var(--line)", fontSize: 13.5, color: "var(--subtle)" }}>
      <span>© 2026 VorldX · Made for India&apos;s fuel stations</span>
      <span>Map, discovery and navigation are provided by Saarthi.</span>
      <nav aria-label="Footer" className="wrap" style={{ gap: 20 }}>
        <Link className="flink" href="/privacy">Privacy</Link>
        <Link className="flink" href="/terms">Terms</Link>
        <Link className="flink" href="/contact">Contact</Link>
        <button type="button" className="flink" onClick={onReplay}>Replay intro</button>
      </nav>
    </footer>
  );
}
