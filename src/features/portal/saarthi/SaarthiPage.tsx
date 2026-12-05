"use client";

import Link from "next/link";
import { Chip } from "@/components/ui/Chip";
import { Freshness } from "@/components/ui/FuelControl";
import { Icon } from "@/components/ui/Icon";
import { Switch } from "@/components/ui/Switch";
import { FUEL_NAMES } from "@/data/outlets";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { minutesSince } from "@/state/selectors";
import { PortalPage } from "../PortalPage";
import { ConditionList } from "../shared/ConditionList";

const SHARED = ["Location", "Fuel types", "Opening hours", "Time-stamped availability"];
const NEVER = ["Documents", "Staff records", "PAN or KYC"];

export function SaarthiPage() {
  const { state, dispatch, outlet, conditions, live, visible, toast } = useActiveOutlet();
  const remaining = conditions.filter((c) => !c.ok).length;
  const avail = state.availability[outlet.id] ?? {};
  return (
    <PortalPage kicker="Saarthi listing" title="Your Saarthi listing" summary="Saarthi takes care of the map, nearby search and navigation. Petrol Partner shares only your public outlet data.">
      <div className="bento">
        <article className="glass tile span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="kicker">Status</span>
            <Chip tone={live ? "t" : "s"} dot={live}>{live ? "Eligible" : "Not eligible yet"}</Chip>
          </div>
          <div className="flex flex-col gap-1.5">
            <h2 className="h2">{live ? "Live on Saarthi" : "Not visible yet"}</h2>
            <p className="lead lead-sm">{live ? "Synced 2 min ago." : `${remaining} ${remaining === 1 ? "condition" : "conditions"} left before ${outlet.label} is shared with Saarthi.`}</p>
          </div>
          <ConditionList conditions={conditions} />
          {!live ? <Link href="/portal/documents" className="btn btn-ghost btn-sm self-start">Finish documents</Link> : null}
          <div className="divider mt-auto flex flex-wrap items-center justify-between gap-4">
            <span className="flex flex-col gap-[3px]"><span className="text-row font-medium">Show this outlet on Saarthi</span><span className="meta">Switch off any time</span></span>
            <Switch on={visible} label="Show this outlet on Saarthi" onChange={(v) => { dispatch({ type: "setVisible", outletId: outlet.id, value: v }); toast(v ? "Visibility switched on" : "Visibility switched off", outlet.label); }} />
          </div>
        </article>

        <article className="glass tile span-3">
          <span className="kicker">What drivers will see</span>
          <div className="glass2 flex flex-col gap-3 rounded-inner p-5">
            <div className="flex flex-col gap-1.5"><b className="font-display text-lead-lg">{outlet.name}</b><span className="meta">{outlet.address}</span><span className="meta">{outlet.hours}</span></div>
            <ul className="list">
              {outlet.fuels.map((f) => (
                <li key={f} className="row justify-between">
                  <b>{FUEL_NAMES[f]}</b>
                  <Freshness minutes={minutesSince(avail[f], state.clock)} status={avail[f]?.status} />
                </li>
              ))}
            </ul>
            {!live || !visible ? <div className="banner banner-s"><Icon name="info" size={18} />This is a preview. It is not shown on Saarthi until every condition is met.</div> : null}
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="kicker">Shared with Saarthi</span>
            <ul className="flex flex-wrap gap-2">{SHARED.map((t) => <li key={t} className="tchip"><Icon name="check" size={14} />{t}</li>)}</ul>
            <span className="kicker">Never shared</span>
            <ul className="flex flex-wrap gap-2">{NEVER.map((t) => <li key={t} className="chip chip-s"><Icon name="lock" size={14} />{t}</li>)}</ul>
            <p className="meta">Discovery numbers from Saarthi are never labelled as sales.</p>
          </div>
        </article>
      </div>
    </PortalPage>
  );
}
