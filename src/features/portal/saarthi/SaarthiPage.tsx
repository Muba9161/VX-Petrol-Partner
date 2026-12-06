"use client";

import Link from "next/link";
import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Switch } from "@/components/ui/Switch";
import { FUEL_NAMES } from "@/data/outlets";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { updateOutletApi } from "@/lib/api/portal.api";
import { freshness, TONE_VAR } from "@/lib/format";
import { minutesSince } from "@/state/selectors";
import { PortalPage } from "../PortalPage";
import { ConditionList } from "../shared/ConditionList";

const SHARED = ["Location", "Fuel types", "Opening hours", "Time-stamped availability"];
const NEVER = ["Documents", "Staff records", "PAN or KYC"];

export default function SaarthiPage() {
  const { state, dispatch, outlet, conditions, live, visible, toast } = useActiveOutlet();
  const remaining = conditions.filter((c) => !c.ok).length;
  const avail = state.availability[outlet.id] ?? {};
  return (
    <PortalPage kicker="Saarthi listing" title="Your Saarthi listing" summary="Saarthi takes care of the map, nearby search and navigation. Petrol Partner shares only your public outlet data.">
      <div className="bento">
        <article className="glass tile span-3">
          <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <span className="kicker">Status</span>
            <Chip tone={live ? "t" : "s"} dot={live}>{live ? "Eligible" : "Not eligible yet"}</Chip>
          </div>
          <div className="stack g6">
            <h2 className="h2">{live ? "Live on Saarthi" : "Not visible yet"}</h2>
            <p className="lead lead-sm">{live ? "Synced 2 min ago." : `${remaining} ${remaining === 1 ? "condition" : "conditions"} left before ${outlet.label} is shared with Saarthi.`}</p>
          </div>
          <ConditionList conditions={conditions} />
          {!live ? <Link href="/portal/documents" className="btn btn-ghost btn-sm" style={{ alignSelf: "flex-start" }}>Finish documents</Link> : null}
          <div className="wrap" style={{ marginTop: "auto", alignItems: "center", justifyContent: "space-between", gap: 16, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
            <span className="stack" style={{ gap: 3 }}><span style={{ fontSize: 14.5, fontWeight: 500 }}>Show this outlet on Saarthi</span><span className="meta">Switch off any time</span></span>
            <Switch
              on={visible}
              label="Show this outlet on Saarthi"
              onChange={async (v) => {
                dispatch({ type: "setVisible", outletId: outlet.id, value: v });
                try {
                  await updateOutletApi(outlet.id, { saarthiVisibilityEnabled: v });
                  toast(v ? "Visibility switched on" : "Visibility switched off", outlet.label);
                } catch {
                  dispatch({ type: "setVisible", outletId: outlet.id, value: !v });
                  toast("Could not update visibility", "Please try again.", "bad");
                }
              }}
            />
          </div>
        </article>

        <article className="glass tile span-3">
          <span className="kicker">What drivers will see</span>
          <div className="glass2 stack g12" style={{ borderRadius: 22, padding: 20 }}>
            <div className="stack g6"><b style={{ fontSize: 18, fontFamily: "var(--font-display)" }}>{outlet.name}</b><span className="meta">{outlet.address}</span><span className="meta">{outlet.hours}</span></div>
            <ul className="list g8">
              {outlet.fuels.map((f) => { const fr = freshness(minutesSince(avail[f], state.clock)); const s = avail[f]?.status; return (
                <li key={f} className="row" style={{ justifyContent: "space-between" }}>
                  <b>{FUEL_NAMES[f]}</b>
                  <span style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, color: "var(--muted)" }}><span className="dot" style={{ background: TONE_VAR[fr.tone] }} aria-hidden="true" />{s ? s.charAt(0).toUpperCase() + s.slice(1) : "Unknown"} · {fr.text}</span>
                </li>
              ); })}
            </ul>
            {!live || !visible ? <div className="banner banner-s"><Icon name="info" size={18} />This is a preview. It is not shown on Saarthi until every condition is met.</div> : null}
          </div>
          <div className="stack g10">
            <span className="kicker">Shared with Saarthi</span>
            <ul className="wrap g8" style={{ listStyle: "none", margin: 0, padding: 0 }}>{SHARED.map((t) => <li key={t} className="tchip"><Icon name="check" size={14} />{t}</li>)}</ul>
            <span className="kicker">Never shared</span>
            <ul className="wrap g8" style={{ listStyle: "none", margin: 0, padding: 0 }}>{NEVER.map((t) => <li key={t} className="chip chip-s"><Icon name="lock" size={14} />{t}</li>)}</ul>
            <p className="meta" style={{ margin: 0 }}>Discovery numbers from Saarthi are never labelled as sales.</p>
          </div>
        </article>
      </div>
    </PortalPage>
  );
}
