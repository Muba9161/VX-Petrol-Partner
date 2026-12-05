"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { FUEL_NAMES } from "@/data/outlets";
import { useApp } from "@/state/AppStore";
import { docCounts, isLive } from "@/state/selectors";
import type { Outlet } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { OutletFormDialog } from "./OutletFormDialog";

export default function OutletsPage() {
  const { state, dispatch, toast } = useApp();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Outlet | null>(null);
  const [adding, setAdding] = useState(false);
  const list = state.outlets.filter((o) => `${o.name} ${o.city} ${o.address}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <PortalPage kicker="Outlets" title="Your outlets" summary={`${state.outlets.length} ${state.outlets.length === 1 ? "outlet" : "outlets"} on your account. Each has its own documents, team and availability.`} outlets={false}>
      <div className="toolbar">
        <div className="search grow">
          <Icon name="search" size={18} />
          <input className="input" type="search" placeholder="Search by name, city or address" aria-label="Search outlets" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add outlet</Button>
      </div>
      {list.length === 0 ? (
        <EmptyState icon="outlets" kicker="No outlets found" text={q ? `No outlet matches “${q}”.` : "Add your first outlet to start its document checklist."} action={q ? <Button onClick={() => setQ("")}>Clear search</Button> : <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add outlet</Button>} />
      ) : (
        <div className="bento">
          {list.map((o) => {
            const c = docCounts(state, o.id);
            const live = isLive(state, o.id);
            const team = state.team.filter((m) => m.outletId === o.id);
            return (
              <article key={o.id} className="glass lift tile span-3">
                <div className="wrap" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div className="stack g6" style={{ minWidth: 0 }}>
                    <h2 className="h2">{o.name}</h2>
                    <span className="meta" style={{ display: "flex", gap: 6, alignItems: "center" }}><Icon name="pin" size={14} />{o.address}</span>
                  </div>
                  <Chip tone={live ? "t" : "s"} dot={live}>{live ? "Live on Saarthi" : "Not live yet"}</Chip>
                </div>
                <div className="stack g8">
                  <span className="wrap" style={{ justifyContent: "space-between", fontSize: 13.5 }}><span style={{ color: "var(--muted)" }}>Documents verified</span><b>{c.verified} of {c.total}</b></span>
                  <Progress pct={c.total ? (c.verified / c.total) * 100 : 0} tone={c.verified === c.total ? "var(--ok)" : "var(--accent)"} />
                </div>
                <ul className="wrap g8" aria-label="Fuel types" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {o.fuels.map((f) => <li key={f} className="tag">{FUEL_NAMES[f]}</li>)}
                  <li className="tag">{o.hours.replace("Open · ", "")}</li>
                  <li className="tag">{team.length} staff</li>
                </ul>
                <div className="wrap g8" style={{ marginTop: "auto" }}>
                  <Link className="btn btn-ghost btn-sm" href="/portal/documents" onClick={() => dispatch({ type: "setOutlet", id: o.id })}>Documents</Link>
                  <Link className="btn btn-ghost btn-sm" href="/portal/availability" onClick={() => dispatch({ type: "setOutlet", id: o.id })}>Availability</Link>
                  <Button small icon="edit" onClick={() => setEditing(o)}>Edit</Button>
                  <Button small onClick={() => { dispatch({ type: "setOutlet", id: o.id }); toast("Outlet selected", o.label); }}>Make active</Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {adding ? <OutletFormDialog onClose={() => setAdding(false)} /> : null}
      {editing ? <OutletFormDialog outlet={editing} onClose={() => setEditing(null)} /> : null}
    </PortalPage>
  );
}
