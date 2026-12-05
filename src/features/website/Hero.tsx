"use client";

import Image from "next/image";
import { useRef } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useReducedMotion } from "@/hooks/useReducedMotion";

const TRUST = [["lock", "Private, encrypted documents"], ["shield", "Human-reviewed verification"], ["users", "Access scoped per outlet"]] as const;

function FloatChip({ icon, tone, title, meta, delay, pulse }: { icon?: "signal" | "doc" | "pump"; tone: "t" | "a"; title: string; meta: string; delay: string; pulse?: boolean }) {
  return (
    <div className="glass2 bob" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 18, animationDelay: delay }}>
      <span className="ibox" style={{ background: `var(--${tone}-bg)`, color: `var(--${tone}-text)` }}>
        {pulse ? <span className="dot pulse" style={{ background: "var(--ok)" }} /> : <Icon name={icon ?? "doc"} size={20} />}
      </span>
      <span className="stack" style={{ gap: 2 }}>
        <span style={{ fontWeight: 600, fontSize: 15 }}>{title}</span>
        <span className="meta">{meta}</span>
      </span>
    </div>
  );
}

export function Hero({ onSignup }: { onSignup: () => void }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const raf = useRef(0);

  const onMove = (e: React.MouseEvent) => {
    if (reduced || raf.current) return;
    const { clientX, clientY } = e;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const px = (clientX - r.left) / r.width - 0.5;
      const py = (clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(1000px) rotateX(${(-py * 12).toFixed(2)}deg) rotateY(${(px * 16).toFixed(2)}deg)`;
    });
  };
  const onLeave = () => { cancelAnimationFrame(raf.current); raf.current = 0; if (ref.current) ref.current.style.transform = ""; };

  return (
    <section style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 56, padding: "88px 0 80px" }}>
      <div className="stack g20" style={{ flex: "1 1 460px", alignItems: "flex-start" }}>
        <span className="glass rise chip" style={{ padding: "8px 14px", fontWeight: 500, color: "var(--text)" }}>
          <span className="kicker" style={{ color: "var(--accent-text)" }}>Founding offer</span>
          50% off your first outlet for 12 months
        </span>
        <h1 className="rise" style={{ margin: 0, fontSize: "clamp(42px, 6vw, 78px)", lineHeight: 1.02, letterSpacing: "-.035em", fontWeight: 600, animationDelay: ".08s" }}>
          Your outlets, verified <span style={{ color: "var(--accent-text)" }}>and live</span> on Saarthi.
        </h1>
        <p className="lead rise" style={{ maxWidth: 540, fontSize: 18, animationDelay: ".16s" }}>
          Petrol Partner is the onboarding and management system for petrol pump owners. Verify your documents, run your team and keep fuel availability current — approved outlets are shared with Saarthi, where drivers find them.
        </p>
        <div className="wrap rise" style={{ gap: 12, animationDelay: ".24s" }}>
          <Button variant="primary" onClick={onSignup}>Join the founding 100<Icon name="arrow" size={18} /></Button>
          <ButtonLink href="/portal">See the owner portal</ButtonLink>
        </div>
        <ul className="rise wrap" aria-label="Trust" style={{ listStyle: "none", margin: 0, padding: 0, gap: "10px 22px", animationDelay: ".32s" }}>
          {TRUST.map(([ic, t]) => (
            <li key={t} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--muted)" }}>
              <span style={{ color: "var(--ok)" }}><Icon name={ic} size={16} /></span>{t}
            </li>
          ))}
        </ul>
      </div>
      <div style={{ flex: "1 1 480px", position: "relative" }} onMouseMove={onMove} onMouseLeave={onLeave}>
        <div ref={ref} className="rise" style={{ position: "relative", transition: "transform .4s var(--ease)", animationDelay: ".2s" }}>
          <div className="glass" style={{ borderRadius: 34, padding: 10 }}>
            <div style={{ position: "relative", aspectRatio: "4 / 4.4", borderRadius: 26, overflow: "hidden" }}>
              <Image src="/assets/hero-nozzles.jpg" alt="Colour-coded fuel nozzles resting on a dispenser" fill priority sizes="(max-width: 980px) 100vw, 520px" className="photo" style={{ opacity: "var(--img-o)", height: "100%" }} />
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, var(--scrim0) 55%, var(--scrim1))" }} />
            </div>
          </div>
          <div style={{ position: "absolute", left: -14, top: 36 }}><FloatChip icon="pump" tone="t" title="Diesel · Available" meta="Updated 3 min ago" delay="0s" /></div>
          <div style={{ position: "absolute", right: -10, top: "42%" }}><FloatChip icon="doc" tone="a" title="GST certificate" meta="Verified · reviewer approved" delay="-2.3s" /></div>
          <div style={{ position: "absolute", left: 22, bottom: 30 }}><FloatChip tone="t" pulse title="Synced to Saarthi" meta="Public outlet fields only" delay="-4.6s" /></div>
        </div>
      </div>
    </section>
  );
}
