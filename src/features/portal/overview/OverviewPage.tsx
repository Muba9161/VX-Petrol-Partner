"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Chip, DocStatusChip, TicketStatusChip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { Switch } from "@/components/ui/Switch";
import { Tabs } from "@/components/ui/Tabs";
import { VerificationRing } from "@/components/ui/VerificationRing";
import { OWNER } from "@/data/session";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { greeting } from "@/lib/datetime";
import { needsUpload } from "@/state/selectors";
import type { OutletDocument } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { ConditionList } from "../shared/ConditionList";
import { ConfirmAllButton } from "../shared/ConfirmAllButton";
import { FuelAvailabilityRows } from "../shared/FuelAvailabilityRows";
import { UploadDialog } from "../shared/UploadDialog";

type OutletView = ReturnType<typeof useActiveOutlet>;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function VerificationTile({ data, onUpload }: { data: OutletView; onUpload: (d: OutletDocument) => void }) {
  const { counts } = data;
  const needing = counts.docs.filter((d) => d.status !== "verified");
  const nextRenewal = counts.docs.filter((d) => d.expiresInDays !== null).sort((a, b) => a.expiresInDays! - b.expiresInDays!)[0];
  return (
    <article className="glass lift tile span-3 rise [animation-delay:.05s]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="kicker">Verification</span>
        <Link href="/portal/documents" className="textbtn">Open checklist</Link>
      </div>
      <div className="flex flex-wrap items-center gap-5.5">
        <VerificationRing verified={counts.verified} total={counts.total} />
        <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
          <h2 className="h2">{needing.length === 0 ? "All documents verified" : `${plural(needing.length, "document needs", "documents need")} attention`}</h2>
          <p className="lead lead-sm">{needing.length === 0 ? "Nothing needs you right now. Renewal reminders go out well before anything expires." : "A reviewer is checking some records. Others may need a clearer copy from you."}</p>
        </div>
      </div>
      {needing.length > 0 ? (
        <ul className="list">
          {needing.slice(0, 3).map((d) => (
            <li key={d.id} className="row">
              <span className="flex min-w-0 flex-[1_1_200px] flex-col gap-[3px]">
                <span className="text-row font-semibold">{d.name}</span>
                <span className="meta">{d.meta}{d.note ? ` — ${d.note}` : ""}</span>
              </span>
              <DocStatusChip status={d.status} />
              {needsUpload(d.status) ? <Button small onClick={() => onUpload(d)}>Upload</Button> : null}
            </li>
          ))}
        </ul>
      ) : nextRenewal ? (
        <div className="banner banner-t"><Icon name="check" size={18} />Next renewal: {nextRenewal.name} in {nextRenewal.expiresInDays} days. Reminders are on.</div>
      ) : null}
    </article>
  );
}

function SaarthiTile({ data }: { data: OutletView }) {
  const { dispatch, outlet, conditions, live, visible, toast } = data;
  const remaining = conditions.filter((c) => !c.ok).length;
  return (
    <article className="glass lift tile span-3 rise [animation-delay:.1s]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="kicker">Saarthi listing</span>
        <Chip tone={live ? "t" : "s"} dot={live}>{live ? "Eligible" : "Not eligible yet"}</Chip>
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 className="h2">{live ? "Live on Saarthi" : "Not visible yet"}</h2>
        <p className="lead lead-sm">{live ? "Synced 2 min ago. Saarthi shows this outlet on its map and in nearby search." : `${plural(remaining, "condition", "conditions")} left before this outlet is shared with Saarthi.`}</p>
      </div>
      <ConditionList conditions={conditions} />
      <div className="divider mt-auto flex flex-wrap items-center justify-between gap-4">
        <span className="flex flex-col gap-[3px]">
          <span className="text-row font-medium">Show this outlet on Saarthi</span>
          <span className="meta">Public fields only — never documents or staff data</span>
        </span>
        <Switch on={visible} label="Show this outlet on Saarthi" onChange={(v) => { dispatch({ type: "setVisible", outletId: outlet.id, value: v }); toast(v ? "Visibility switched on" : "Visibility switched off", outlet.label); }} />
      </div>
    </article>
  );
}

function OnShiftTile({ data }: { data: OutletView }) {
  const { team } = data;
  const onShift = team.filter((m) => m.state === "on-shift");
  return (
    <article className="glass lift tile span-2 rise [animation-delay:.2s]">
      <span className="kicker">On shift now</span>
      <div className="flex items-baseline gap-2">
        <span className="figure text-fig-xl tracking-display">{onShift.length}</span>
        <span className="text-body text-muted">of {team.length} staff</span>
      </div>
      {onShift.length === 0 ? <EmptyState kicker="No one on shift" text="Nobody has clocked in at this outlet yet." /> : (
        <ul className="list">
          {onShift.slice(0, 3).map((p, i) => (
            <li key={p.id} className="flex items-center gap-3">
              <Avatar name={p.name} index={i} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-ui font-semibold">{p.name}</span>
                <span className="meta">{p.role} · {p.since}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <ButtonLink href="/portal/team?invite=1" icon="plus">Invite staff</ButtonLink>
    </article>
  );
}

function ComingUpTile({ data }: { data: OutletView }) {
  const { state, outlet, counts } = data;
  const [tab, setTab] = useState<"renewals" | "maintenance">("renewals");
  const [bars, setBars] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setBars(true), 150);
    return () => clearTimeout(t);
  }, []);
  const renewals = counts.docs.filter((d) => d.expiresInDays !== null).sort((a, b) => a.expiresInDays! - b.expiresInDays!).slice(0, 3);
  const tickets = state.tickets.filter((t) => t.outletId === outlet.id).slice(0, 3);

  return (
    <article className="glass lift tile span-6 rise [animation-delay:.25s]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1.5"><span className="kicker">Coming up</span><h2 className="h2">{tab === "renewals" ? "Document renewals" : "Maintenance tickets"}</h2></div>
        <Tabs label="Choose list" value={tab} onChange={setTab} tabs={[{ id: "renewals", label: "Renewals" }, { id: "maintenance", label: "Maintenance" }]} />
      </div>
      {tab === "renewals" ? (
        renewals.length ? (
          <ul className="tri gap-2.5">
            {renewals.map((r) => {
              const days = r.expiresInDays!;
              const soon = days <= 30;
              return (
                <li key={r.id} className="cell">
                  <span className="flex flex-wrap items-baseline justify-between gap-2.5">
                    <span className="text-row font-semibold">{r.name}</span>
                    <span className={`whitespace-nowrap text-control font-semibold ${soon ? "text-a-text" : "text-t-text"}`}>{days} days</span>
                  </span>
                  <span className="meta">{soon ? "Reminder sent to you and the outlet manager" : "Upload the renewed copy when ready"}</span>
                  <Progress pct={bars ? Math.max(6, Math.round((days / 365) * 100)) : 0} tone={soon ? "warn" : "ok"} />
                </li>
              );
            })}
          </ul>
        ) : <EmptyState kicker="No renewals" text="No documents at this outlet have an expiry date yet." />
      ) : tickets.length ? (
        <ul className="tri gap-2.5">
          {tickets.map((t) => (
            <li key={t.id} className="cell">
              <span className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-row font-semibold">{t.title}</span>
                <TicketStatusChip status={t.status} />
              </span>
              <span className="meta">{t.note}</span>
            </li>
          ))}
        </ul>
      ) : <EmptyState kicker="No tickets" text="No maintenance tickets for this outlet." action={<ButtonLink href="/portal/operations" variant="primary">Open operations</ButtonLink>} />}
    </article>
  );
}

export function OverviewPage() {
  const data = useActiveOutlet();
  const { outlet, counts, conditions, live } = data;
  const [hello, setHello] = useState("Welcome");
  const [upload, setUpload] = useState<OutletDocument | null>(null);
  // The greeting depends on the visitor's clock, so it is set after hydration.
  useEffect(() => { setHello(greeting(new Date().getHours())); }, []);
  const remaining = conditions.filter((c) => !c.ok).length;

  return (
    <PortalPage
      kicker="Overview"
      title={`${hello}, ${OWNER.firstName}`}
      summary={live && counts.verified === counts.total ? outlet.summaryLive : `${outlet.label} needs ${plural(remaining, "more condition", "more conditions")} before it can go live on Saarthi.`}
    >
      <div className="bento">
        <VerificationTile data={data} onUpload={setUpload} />
        <SaarthiTile data={data} />
        <article className="glass lift tile span-4 rise [animation-delay:.15s]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1.5"><span className="kicker">Fuel availability</span><h2 className="h2">What drivers will see</h2></div>
            <ConfirmAllButton small outletId={outlet.id} />
          </div>
          <FuelAvailabilityRows />
          <p className="meta">Fresh for 15 minutes · “may have changed” up to an hour · unconfirmed after that. Unknown is never shown as available.</p>
        </article>
        <OnShiftTile data={data} />
        <ComingUpTile data={data} />
      </div>
      {upload ? <UploadDialog doc={upload} onClose={() => setUpload(null)} /> : null}
    </PortalPage>
  );
}
