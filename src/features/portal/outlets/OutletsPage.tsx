"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { Switch } from "@/components/ui/Switch";
import { FUEL_NAMES } from "@/data/fuels";
import { ApiClientError } from "@/lib/api/client";
import { mapApiOutletToDomain } from "@/lib/api/mappers";
import { listEntitiesApi, listOutletsApi, updateOutletApi } from "@/lib/api/portal.api";
import { useApp } from "@/state/AppStore";
import type { Outlet } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { OutletFormDialog } from "./OutletFormDialog";
import { useOutletFigures } from "./useOutletFigures";

export default function OutletsPage() {
  const { state, dispatch, toast } = useApp();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Outlet | null>(null);
  const [adding, setAdding] = useState(false);

  const figures = useOutletFigures(state.outlets.map((o) => o.id));
  const list = state.outlets.filter((o) =>
    `${o.name} ${o.city} ${o.state ?? ""} ${o.omcBrand ?? ""} ${o.address}`
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );

  const refreshOutlets = async () => {
    dispatch({ type: "setPortalStatus", status: "loading" });
    try {
      const [outlets, entities] = await Promise.all([
        listOutletsApi(),
        listEntitiesApi().catch(() => []),
      ]);
      dispatch({
        type: "hydrateTenant",
        authUser: state.authUser,
        organization: state.organization,
        memberships: state.memberships,
        entities,
        outlets: outlets.map(mapApiOutletToDomain),
      });
    } catch (err) {
      dispatch({
        type: "setPortalStatus",
        status: "error",
        error: err instanceof ApiClientError ? err.message : "Could not load outlets.",
      });
    }
  };

  const toggleOpen = async (o: Outlet, nextOpen: boolean) => {
    dispatch({ type: "updateOutlet", id: o.id, patch: { open: nextOpen } });
    try {
      await updateOutletApi(o.id, { isOpen: nextOpen });
      toast(nextOpen ? "Outlet marked open" : "Outlet marked closed", o.label);
    } catch (err) {
      dispatch({ type: "updateOutlet", id: o.id, patch: { open: !nextOpen } });
      toast(
        "Update failed",
        err instanceof ApiClientError ? err.message : "Could not update outlet status.",
        "bad",
      );
    }
  };

  return (
    <PortalPage
      kicker="Outlets"
      title="Your outlets"
      summary={`${state.outlets.length} ${state.outlets.length === 1 ? "outlet" : "outlets"} on your account. Each has its own documents, team and availability.`}
      outlets={false}
      onRetry={refreshOutlets}
    >
      <div className="toolbar">
        <div className="search grow">
          <Icon name="search" size={18} />
          <input
            className="input"
            type="search"
            placeholder="Search by name, city, state or OMC"
            aria-label="Search outlets"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      {list.length === 0 ? (
        <EmptyState
          icon="outlets"
          kicker="No outlets found"
          text={q ? `No outlet matches “${q}”.` : "Add your first outlet to start its document checklist."}
          action={
            q ? (
              <Button onClick={() => setQ("")}>Clear search</Button>
            ) : (
              <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
                Add outlet
              </Button>
            )
          }
        />
      ) : (
        <div className="bento">
          {list.map((o) => {
            const loaded = figures[o.id];
            const { documents = null, live = null, staff = null } = loaded ?? {};
            const entity = state.entities.find((e) => e.id === o.businessEntityId);
            return (
              <article key={o.id} className="glass lift tile span-3">
                <div className="wrap" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div className="stack g6" style={{ minWidth: 0 }}>
                    <h2 className="h2">{o.name}</h2>
                    <span className="meta" style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <Icon name="pin" size={14} />
                      {o.address}
                    </span>
                    {entity ? (
                      <span className="meta">
                        {entity.legalName} ({entity.panMasked})
                      </span>
                    ) : null}
                  </div>
                  <div className="stack g6" style={{ alignItems: "flex-end" }}>
                    {live !== null ? (
                      <Chip tone={live ? "t" : "s"} dot={live}>
                        {live ? "Live on Saarthi" : "Not live yet"}
                      </Chip>
                    ) : null}
                    <Chip tone={o.open ? "t" : "a"}>
                      {o.open ? "Open" : "Closed"}
                    </Chip>
                  </div>
                </div>
                {!loaded ? (
                  <div className="skel" style={{ height: 32 }} role="status" aria-label="Loading" />
                ) : documents ? (
                  <div className="stack g8">
                    <span className="wrap" style={{ justifyContent: "space-between", fontSize: 13.5 }}>
                      <span style={{ color: "var(--muted)" }}>Documents verified</span>
                      <b>
                        {documents.verified} of {documents.total}
                      </b>
                    </span>
                    <Progress
                      pct={documents.total ? (documents.verified / documents.total) * 100 : 0}
                      tone={documents.verified === documents.total && documents.total > 0 ? "var(--ok)" : "var(--accent)"}
                    />
                  </div>
                ) : null}
                <ul className="wrap g8" aria-label="Fuel types and metadata" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {o.omcBrand ? <li className="tag">{o.omcBrand}</li> : null}
                  {o.fuels.map((f) => (
                    <li key={f} className="tag">
                      {FUEL_NAMES[f]}
                    </li>
                  ))}
                  {o.state && o.pincode ? (
                    <li className="tag">
                      {o.city}, {o.state} · {o.pincode}
                    </li>
                  ) : null}
                  <li className="tag">{o.hours.replace("Open · ", "")}</li>
                  {staff !== null ? <li className="tag">{staff} staff</li> : null}
                </ul>
                <div
                  className="wrap"
                  style={{
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    paddingTop: 12,
                    borderTop: "1px solid var(--line)",
                  }}
                >
                  <span className="meta">Outlet currently open</span>
                  <Switch
                    on={o.open}
                    label={`Mark ${o.label} as open`}
                    onChange={(v) => toggleOpen(o, v)}
                  />
                </div>
                <div className="wrap g8" style={{ marginTop: "auto" }}>
                  <Link
                    className="btn btn-ghost btn-sm"
                    href="/portal/documents"
                    onClick={() => dispatch({ type: "setOutlet", id: o.id })}
                  >
                    Documents
                  </Link>
                  <Link
                    className="btn btn-ghost btn-sm"
                    href="/portal/availability"
                    onClick={() => dispatch({ type: "setOutlet", id: o.id })}
                  >
                    Availability
                  </Link>
                  <Button small icon="edit" onClick={() => setEditing(o)}>
                    Edit
                  </Button>
                  <Button
                    small
                    onClick={() => {
                      dispatch({ type: "setOutlet", id: o.id });
                      toast("Outlet selected", o.label);
                    }}
                  >
                    Make active
                  </Button>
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
