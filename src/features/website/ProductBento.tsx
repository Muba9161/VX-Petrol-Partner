"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Chip, DocStatusChip, Tag } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { SegmentedAvailability } from "@/components/ui/FuelControl";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DOC_STAGES, type AvailabilityStatus } from "@/types/domain";

const DEMO_DOCS = [
  { name: "PAN card", meta: "Registry matched · reviewer approved", status: "verified" },
  { name: "GST certificate", meta: "GSTIN and legal name match PAN", status: "verified" },
  { name: "PESO licence", meta: "No registry check available", status: "manual" },
  { name: "Trade licence", meta: "Reading the file", status: "processing" },
] as const;

function VerificationTile() {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState(2);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    if (reduced || pinned) return;
    const id = setInterval(() => setStage((s) => (s + 1) % DOC_STAGES.length), 1400);
    return () => clearInterval(id);
  }, [reduced, pinned]);
  const progress = (stage / (DOC_STAGES.length - 1)) * 100;

  return (
    <article className="glass lift tile-lg span-4 row-2">
      <div className="stack g10">
        <span className="kicker">Onboarding &amp; verification</span>
        <h3 className="h3">A checklist that knows your paperwork.</h3>
        <p className="lead" style={{ fontSize: 15.5, maxWidth: 560 }}>
          Built for your entity type, OMC and licences. Smart OCR reads each file, registries confirm the details and a reviewer signs off. OMC, PESO and Legal Metrology records are never approved on OCR alone.
        </p>
      </div>
      <div className="glass2 stack g16" style={{ borderRadius: 22, padding: 18 }}>
        <ol aria-label="Verification stages" className="wrap g8" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {DOC_STAGES.map((label, i) => (
            <li key={label}>
              <button type="button" className="stage" style={{ background: "none", cursor: "pointer", minHeight: 44 }} data-state={i < stage ? "done" : i === stage ? "current" : "next"} aria-current={i === stage ? "step" : undefined} onClick={() => { setPinned(true); setStage(i); }}>
                {label}
              </button>
            </li>
          ))}
        </ol>
        <div className="progress"><span style={{ width: `${progress}%`, background: "linear-gradient(90deg, var(--ok), var(--accent))" }} /></div>
        <ul className="list">
          {DEMO_DOCS.map((d) => (
            <li key={d.name} className="row">
              <span className="ibox"><Icon name="doc" size={19} /></span>
              <span className="stack" style={{ flex: "1 1 180px", gap: 3, minWidth: 0 }}>
                <span style={{ fontWeight: 600, fontSize: 14.5 }}>{d.name}</span>
                <span className="meta">{d.meta}</span>
              </span>
              <DocStatusChip status={d.status} />
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function AvailabilityTile() {
  const [state, setState] = useState<Record<string, AvailabilityStatus | null>>({ Petrol: "available", Diesel: "limited" });
  const [minutes, setMinutes] = useState<Record<string, number>>({ Petrol: 3, Diesel: 26 });
  return (
    <article className="glass lift span-2" style={{ borderRadius: 28, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{ position: "relative", height: 120 }}>
        <Image src="/assets/nozzle-car.jpg" alt="Fuel nozzle in a car's tank" fill sizes="(max-width: 980px) 100vw, 400px" className="photo" style={{ opacity: "var(--img-o)", height: "100%" }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, var(--scrim0) 20%, var(--scrim1))" }} />
      </div>
      <div className="stack g14" style={{ padding: 24 }}>
        <span className="kicker">Fuel availability</span>
        <h3 className="h2" style={{ fontSize: 22 }}>Status drivers can trust.</h3>
        {Object.keys(state).map((name) => (
          <div key={name} className="stack g8">
            <span style={{ fontWeight: 600 }}>{name}</span>
            <SegmentedAvailability name={name} value={state[name]!} onPick={(s) => { setState((p) => ({ ...p, [name]: s })); setMinutes((p) => ({ ...p, [name]: 0 })); }} />
            <span className="meta" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="dot" style={{ background: minutes[name]! <= 15 ? "var(--ok)" : "var(--warn)" }} />
              {minutes[name] === 0 ? "Updated just now · fresh" : `Reported ${minutes[name]} min ago · ${minutes[name]! <= 15 ? "fresh" : "may have changed"}`}
            </span>
          </div>
        ))}
        <p className="meta" style={{ margin: 0 }}>Reports older than an hour are labelled unconfirmed — never shown as live stock.</p>
      </div>
    </article>
  );
}

function TeamTile() {
  return (
    <article className="glass lift tile span-2">
      <span className="kicker">Team &amp; operations</span>
      <h3 className="h2">Every role, scoped to the right outlet.</h3>
      <div style={{ display: "flex", alignItems: "center" }}>
        {["Ravi K.", "Suresh P.", "Anita M.", "Neha S."].map((n, i) => <Avatar key={n} name={n} index={i} stacked />)}
        <span className="avatar stacked" style={{ background: "var(--chip)", color: "var(--chip-t)" }}>+4</span>
      </div>
      <ul aria-label="Built-in roles" className="wrap g8" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {["Owner", "Outlet manager", "Supervisor", "Fuel attendant", "HR", "Accountant"].map((r) => <Tag key={r}>{r}</Tag>)}
      </ul>
      <ul className="list g8" style={{ fontSize: 14, color: "var(--muted)" }}>
        <li style={{ display: "flex", gap: 10, alignItems: "center" }}><Icon name="clock" size={16} />Shifts, attendance and leave</li>
        <li style={{ display: "flex", gap: 10, alignItems: "center" }}><Icon name="wrench" size={16} />Equipment and maintenance log</li>
      </ul>
    </article>
  );
}

function SaarthiTile() {
  return (
    <article id="saarthi" className="glass lift span-6" style={{ position: "relative", borderRadius: 28, overflow: "hidden", scrollMarginTop: 110 }}>
      <Image src="/assets/india-highway-night.jpg" alt="Traffic light trails on a highway in Gurugram at night" fill sizes="100vw" className="photo" style={{ opacity: "var(--img-o)", height: "100%" }} />
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, var(--scrim1) 15%, var(--scrim0))" }} />
      <div className="wrap" style={{ position: "relative", gap: 32, padding: "clamp(22px, 3vw, 40px)", alignItems: "center", justifyContent: "space-between" }}>
        <div className="stack g14" style={{ flex: "1 1 340px", maxWidth: 560 }}>
          <span className="kicker" style={{ color: "var(--muted)" }}>Saarthi listing</span>
          <h3 className="h3">Verified outlets go live where drivers already are.</h3>
          <p className="lead" style={{ fontSize: 15.5, maxWidth: 520 }}>When your outlet is verified, subscribed and switched on, its public profile is shared with Saarthi. Saarthi takes care of the map, nearby search and navigation.</p>
          <ul aria-label="Shared with Saarthi" className="wrap g8" style={{ listStyle: "none", margin: "4px 0 0", padding: 0 }}>
            {["Location", "Fuel types", "Opening hours", "Time-stamped availability"].map((t) => <li key={t} className="tchip"><Icon name="check" size={14} />{t}</li>)}
          </ul>
          <p className="meta" style={{ margin: 0, display: "flex", alignItems: "center", gap: 8, color: "var(--muted)" }}><Icon name="lock" size={14} />Never shared: documents, staff records, PAN or KYC.</p>
        </div>
        <div className="glass2 stack g16" style={{ flex: "1 1 320px", maxWidth: 420, borderRadius: 24, padding: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span className="stack" style={{ gap: 3 }}><span style={{ fontWeight: 600, fontSize: 14 }}>Petrol Partner</span><span className="meta">Your outlet</span></span>
            <span aria-hidden="true" style={{ position: "relative", flex: 1, borderTop: "2px dashed var(--ok)", opacity: 0.8 }}><span className="travel" /></span>
            <span className="stack" style={{ gap: 3, padding: "8px 12px", borderRadius: 14, background: "var(--t-bg)", border: "1px solid var(--t-b)" }}><span style={{ fontWeight: 600, fontSize: 14, color: "var(--t-text)" }}>Saarthi</span><span className="meta">Drivers nearby</span></span>
          </div>
          <ul aria-label="Eligibility checks" className="list g8" style={{ fontSize: 14 }}>
            {["Outlet verified", "Regulatory clearance", "Subscription active", "Owner account active", "Visibility switched on", "Outlet open"].map((c) => (
              <li key={c} style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ color: "var(--ok)" }}><Icon name="check" size={16} /></span>{c}</li>
            ))}
          </ul>
          <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
            <span className="dot pulse" style={{ background: "var(--ok)" }} /><span style={{ fontWeight: 600 }}>Eligible</span><span className="meta">· synced 2 min ago</span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductBento() {
  return (
    <section id="product" style={{ padding: "48px 0 40px", scrollMarginTop: 110 }}>
      <div className="wrap" style={{ alignItems: "flex-end", justifyContent: "space-between", gap: 20, marginBottom: 32 }}>
        <div className="stack g10">
          <span className="kicker">Product</span>
          <h2 style={{ margin: 0, fontSize: "clamp(32px, 4vw, 52px)", lineHeight: 1.05, letterSpacing: "-.03em", fontWeight: 600, maxWidth: 640 }}>The work behind every pump, in one calm place.</h2>
        </div>
        <p className="lead" style={{ maxWidth: 400, fontSize: 16 }}>Onboarding, staff, availability and your Saarthi listing — built around how an outlet actually runs.</p>
      </div>
      <div className="bento">
        <VerificationTile />
        <AvailabilityTile />
        <TeamTile />
        <SaarthiTile />
      </div>
    </section>
  );
}
