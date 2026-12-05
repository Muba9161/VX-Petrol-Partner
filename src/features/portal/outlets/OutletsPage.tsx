"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip, Tag } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { FUEL_NAMES } from "@/data/outlets";
import { useApp } from "@/state/AppStore";
import { docCounts, isLive } from "@/state/selectors";
import type { Outlet } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { OutletFormDialog } from "./OutletFormDialog";

export function OutletsPage() {
  const { state, dispatch, toast } = useApp();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Outlet | null>(null);
  const [adding, setAdding] = useState(false);
  const query = q.trim().toLowerCase();
  const list = state.outlets.filter((o) => `${o.name} ${o.city} ${o.address}`.toLowerCase().includes(query));
  const select = (id: string) => dispatch({ type: "setOutlet", id });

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
        <EmptyState
          icon="outlets"
          kicker="No outlets found"
          text={q ? `No outlet matches “${q}”.` : "Add your first outlet to start its document checklist."}
          action={q ? <Button onClick={() => setQ("")}>Clear search</Button> : <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add outlet</Button>}
        />
      ) : (
        <div className="bento">
          {list.map((o) => {
            const c = docCounts(state, o.id);
            const live = isLive(state, o.id);
            const staff = state.team.filter((m) => m.outletId === o.id).length;
            return (
              <article key={o.id} className="glass lift tile span-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <h2 className="h2">{o.name}</h2>
                    <span className="meta flex items-center gap-1.5"><Icon name="pin" size={14} />{o.address}</span>
                  </div>
                  <Chip tone={live ? "t" : "s"} dot={live}>{live ? "Live on Saarthi" : "Not live yet"}</Chip>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="flex flex-wrap justify-between text-small"><span className="text-muted">Documents verified</span><b>{c.verified} of {c.total}</b></span>
                  <Progress pct={c.total ? (c.verified / c.total) * 100 : 0} tone={c.verified === c.total ? "ok" : "accent"} />
                </div>
                <ul className="flex flex-wrap gap-2" aria-label="Fuel types">
                  {o.fuels.map((f) => <Tag key={f}>{FUEL_NAMES[f]}</Tag>)}
                  <Tag>{o.hours.replace("Open · ", "")}</Tag>
                  <Tag>{staff} staff</Tag>
                </ul>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Link className="btn btn-ghost btn-sm" href="/portal/documents" onClick={() => select(o.id)}>Documents</Link>
                  <Link className="btn btn-ghost btn-sm" href="/portal/availability" onClick={() => select(o.id)}>Availability</Link>
                  <Button small icon="edit" onClick={() => setEditing(o)}>Edit</Button>
                  <Button small onClick={() => { select(o.id); toast("Outlet selected", o.label); }}>Make active</Button>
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
