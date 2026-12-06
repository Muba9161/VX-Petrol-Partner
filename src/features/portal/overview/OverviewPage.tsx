"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Chip, DocStatusChip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { Switch } from "@/components/ui/Switch";
import { Tabs } from "@/components/ui/Tabs";
import { VerificationRing } from "@/components/ui/VerificationRing";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { updateOutletApi } from "@/lib/api/portal.api";
import { greeting } from "@/lib/format";
import { PortalPage } from "../PortalPage";
import { ConditionList } from "../shared/ConditionList";
import { FuelAvailabilityRows } from "../shared/FuelAvailabilityRows";
import { UploadDialog } from "../shared/UploadDialog";
import type { OutletDocument, TicketStatus } from "@/types/domain";

const TICKET_CHIP: Record<TicketStatus, "a" | "s" | "t"> = { Open: "a", "In progress": "a", Scheduled: "s", Closed: "t" };

export default function OverviewPage() {
  const { state, dispatch, outlet, counts, conditions, live, visible, team, toast } = useActiveOutlet();
  const [tab, setTab] = useState<"renewals" | "maintenance">("renewals");
  const [hello, setHello] = useState("Welcome");
  const [upload, setUpload] = useState<OutletDocument | null>(null);
  const [bars, setBars] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      setHello(greeting(new Date().getHours()));
      setBars(true);
    }, 50);
    return () => clearTimeout(t);
  }, []);

  const needing = counts.docs.filter((d) => d.status !== "verified");
  const remaining = conditions.filter((c) => !c.ok).length;
  const onShift = team.filter((m) => m.state === "on-shift");
  const renewals = counts.docs.filter((d) => d.expiresInDays !== null).sort((a, b) => a.expiresInDays! - b.expiresInDays!).slice(0, 3);
  const tickets = state.tickets.filter((t) => t.outletId === outlet.id).slice(0, 3);
  const nextRenewal = renewals[0];

  const firstName = state.authUser?.name.split(/\s+/)[0] ?? "Owner";
  const actorName = state.authUser?.name ?? "Owner";

  return (
    <PortalPage
      kicker="Overview"
      title={`${hello}, ${firstName}`}
      summary={live && counts.verified === counts.total ? outlet.summaryLive : `${outlet.label} needs ${remaining} more ${remaining === 1 ? "condition" : "conditions"} before it can go live on Saarthi.`}
    >
      <div className="bento">
        <article className="glass lift tile span-3 rise" style={{ animationDelay: ".05s" }}>
          <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <span className="kicker">Verification</span>
            <Link href="/portal/documents" className="textbtn" style={{ display: "inline-flex", alignItems: "center" }}>Open checklist</Link>
          </div>
          <div className="wrap" style={{ alignItems: "center", gap: 22 }}>
            <VerificationRing verified={counts.verified} total={counts.total} />
            <div className="stack g6" style={{ flex: "1 1 200px", minWidth: 0 }}>
              <h2 className="h2">{needing.length === 0 ? "All documents verified" : `${needing.length} ${needing.length === 1 ? "document needs" : "documents need"} attention`}</h2>
              <p className="lead lead-sm">{needing.length === 0 ? "Nothing needs you right now. Renewal reminders go out well before anything expires." : "A reviewer is checking some records. Others may need a clearer copy from you."}</p>
            </div>
          </div>
          {needing.length > 0 ? (
            <ul className="list">
              {needing.slice(0, 3).map((d) => (
                <li key={d.id} className="row">
                  <span className="stack" style={{ flex: "1 1 200px", minWidth: 0, gap: 3 }}>
                    <span style={{ fontWeight: 600, fontSize: 14.5 }}>{d.name}</span>
                    <span className="meta">{d.meta}{d.note ? ` — ${d.note}` : ""}</span>
                  </span>
                  <DocStatusChip status={d.status} />
                  {d.status === "resubmit" || d.status === "missing" || d.status === "rejected" || d.status === "expired" ? <Button small onClick={() => setUpload(d)}>Upload</Button> : null}
                </li>
              ))}
            </ul>
          ) : nextRenewal ? (
            <div className="banner banner-t"><Icon name="check" size={18} />Next renewal: {nextRenewal.name} in {nextRenewal.expiresInDays} days. Reminders are on.</div>
          ) : null}
        </article>

        <article className="glass lift tile span-3 rise" style={{ animationDelay: ".1s" }}>
          <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <span className="kicker">Saarthi listing</span>
            <Chip tone={live ? "t" : "s"} dot={live}>{live ? "Eligible" : "Not eligible yet"}</Chip>
          </div>
          <div className="stack g6">
            <h2 className="h2">{live ? "Live on Saarthi" : "Not visible yet"}</h2>
            <p className="lead lead-sm">{live ? "Synced 2 min ago. Saarthi shows this outlet on its map and in nearby search." : `${remaining} ${remaining === 1 ? "condition" : "conditions"} left before this outlet is shared with Saarthi.`}</p>
          </div>
          <ConditionList conditions={conditions} />
          <div className="wrap" style={{ marginTop: "auto", alignItems: "center", justifyContent: "space-between", gap: 16, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
            <span className="stack" style={{ gap: 3 }}>
              <span style={{ fontSize: 14.5, fontWeight: 500 }}>Show this outlet on Saarthi</span>
              <span className="meta">Public fields only — never documents or staff data</span>
            </span>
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

        <article className="glass lift tile span-4 rise" style={{ animationDelay: ".15s" }}>
          <div className="wrap" style={{ alignItems: "flex-end", justifyContent: "space-between", gap: 12 }}>
            <div className="stack g6"><span className="kicker">Fuel availability</span><h2 className="h2">What drivers will see</h2></div>
            <Button small icon="check" onClick={() => { dispatch({ type: "confirmAll", outletId: outlet.id, by: actorName }); toast("All known fuels confirmed", "Updated just now · fresh"); }}>Confirm all unchanged</Button>
          </div>
          <FuelAvailabilityRows />
          <p className="meta" style={{ margin: 0 }}>Fresh for 15 minutes · “may have changed” up to an hour · unconfirmed after that. Unknown is never shown as available.</p>
        </article>

        <article className="glass lift tile span-2 rise" style={{ animationDelay: ".2s" }}>
          <span className="kicker">On shift now</span>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ font: "600 44px/1 var(--font-display)", letterSpacing: "-.03em", color: "var(--strong)" }}>{onShift.length}</span>
            <span style={{ fontSize: 15, color: "var(--muted)" }}>of {team.length} staff</span>
          </div>
          {onShift.length === 0 ? <EmptyState kicker="No one on shift" text="Nobody has clocked in at this outlet yet." /> : (
            <ul className="list g12">
              {onShift.slice(0, 3).map((p, i) => (
                <li key={p.id} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Avatar name={p.name} index={i} />
                  <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{p.name}</span>
                    <span className="meta">{p.role} · {p.since}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <ButtonLink href="/portal/team?invite=1" icon="plus" className="" >Invite staff</ButtonLink>
        </article>

        <article className="glass lift tile span-6 rise" style={{ animationDelay: ".25s" }}>
          <div className="wrap" style={{ alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div className="stack g6"><span className="kicker">Coming up</span><h2 className="h2">{tab === "renewals" ? "Document renewals" : "Maintenance tickets"}</h2></div>
            <Tabs label="Choose list" value={tab} onChange={setTab} tabs={[{ id: "renewals", label: "Renewals" }, { id: "maintenance", label: "Maintenance" }]} />
          </div>
          {tab === "renewals" ? (
            renewals.length ? (
              <ul className="tri list" style={{ display: "grid" }}>
                {renewals.map((r) => {
                  const soon = r.expiresInDays! <= 30;
                  return (
                    <li key={r.id} className="cell">
                      <span className="wrap" style={{ justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                        <span style={{ fontWeight: 600, fontSize: 14.5 }}>{r.name}</span>
                        <span style={{ fontSize: 13, fontWeight: 600, color: soon ? "var(--a-text)" : "var(--t-text)", whiteSpace: "nowrap" }}>{r.expiresInDays} days</span>
                      </span>
                      <span className="meta">{soon ? "Reminder sent to you and the outlet manager" : "Upload the renewed copy when ready"}</span>
                      <Progress pct={bars ? Math.max(6, Math.round((r.expiresInDays! / 365) * 100)) : 0} tone={soon ? "var(--warn)" : "var(--ok)"} />
                    </li>
                  );
                })}
              </ul>
            ) : <EmptyState kicker="No renewals" text="No documents at this outlet have an expiry date yet." />
          ) : tickets.length ? (
            <ul className="tri list" style={{ display: "grid" }}>
              {tickets.map((t) => (
                <li key={t.id} className="cell">
                  <span className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <span style={{ fontWeight: 600, fontSize: 14.5 }}>{t.title}</span>
                    <Chip tone={TICKET_CHIP[t.status]}>{t.status}</Chip>
                  </span>
                  <span className="meta">{t.note}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState kicker="No tickets" text="No maintenance tickets for this outlet." action={<ButtonLink href="/portal/operations" variant="primary">Open operations</ButtonLink>} />}
        </article>
      </div>
      {upload ? <UploadDialog doc={upload} onClose={() => setUpload(null)} /> : null}
    </PortalPage>
  );
}
