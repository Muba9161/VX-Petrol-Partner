"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip, LeaveStatusChip, TicketStatusChip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import type { TicketStatus } from "@/types/domain";
import { PortalPage } from "../PortalPage";
import { TicketDialog } from "./TicketDialog";

type Tab = "maintenance" | "shifts" | "leave";
const STATUSES: TicketStatus[] = ["Open", "In progress", "Scheduled", "Closed"];

export function OperationsPage() {
  const { state, dispatch, outlet, team, toast } = useActiveOutlet();
  const [tab, setTab] = useState<Tab>("maintenance");
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState<"all" | TicketStatus>("all");
  const memberIds = new Set(team.map((m) => m.id));
  const tickets = state.tickets.filter((t) => t.outletId === outlet.id && (status === "all" || t.status === status));
  const shifts = state.shifts.filter((s) => memberIds.has(s.memberId));
  const leaves = state.leaves.filter((l) => memberIds.has(l.memberId));
  const who = (id: string) => state.team.find((m) => m.id === id);

  return (
    <PortalPage
      kicker="Operations"
      title="Run the outlet"
      summary={`${outlet.name}. Shifts, attendance, leave and the equipment log in one place.`}
      actions={tab === "maintenance" ? <Button icon="plus" onClick={() => setCreating(true)}>New ticket</Button> : null}
    >
      <section className="glass tile" aria-label="Operations">
        <Tabs label="Operations sections" value={tab} onChange={setTab} tabs={[{ id: "maintenance", label: "Maintenance" }, { id: "shifts", label: "Shifts & attendance" }, { id: "leave", label: "Leave" }]} />

        {tab === "maintenance" ? (
          <>
            <Tabs label="Filter tickets" value={status} onChange={setStatus} tabs={[{ id: "all", label: "All" }, ...STATUSES.map((s) => ({ id: s, label: s }))]} />
            {tickets.length === 0 ? <EmptyState icon="wrench" kicker="No tickets" text="No maintenance tickets match this view." action={<Button variant="primary" icon="plus" onClick={() => setCreating(true)}>New ticket</Button>} /> : (
              <ul className="tri gap-2.5">
                {tickets.map((t) => (
                  <li key={t.id} className="cell">
                    <span className="flex flex-wrap items-center justify-between gap-2.5"><b className="text-row">{t.title}</b><TicketStatusChip status={t.status} /></span>
                    <span className="meta">{t.note}</span>
                    <select
                      className="input select h-10"
                      aria-label={`Status for ${t.title}`}
                      value={t.status}
                      onChange={(e) => { dispatch({ type: "setTicket", id: t.id, status: e.target.value as TicketStatus }); toast("Ticket updated", `${t.title} · ${e.target.value}`); }}
                    >
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}

        {tab === "shifts" ? (
          shifts.length === 0 ? <EmptyState icon="clock" kicker="No shifts" text="No shifts are scheduled for this outlet." /> : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Person</th><th>Day</th><th>Shift</th><th>Attendance</th></tr></thead>
                <tbody>
                  {shifts.map((s, i) => {
                    const m = who(s.memberId);
                    if (!m) return null;
                    const on = m.state === "on-shift";
                    return (
                      <tr key={s.id}>
                        <td><span className="flex items-center gap-3"><Avatar name={m.name} index={i} /><span className="flex flex-col gap-0.5"><b>{m.name}</b><span className="meta">{m.role}</span></span></span></td>
                        <td>{s.day}</td>
                        <td>{s.time}</td>
                        <td>{s.day === "Today" ? <Chip tone={on ? "t" : "s"} dot={on}>{on ? m.since : "Not clocked in"}</Chip> : <Chip tone="s">Scheduled</Chip>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : null}

        {tab === "leave" ? (
          leaves.length === 0 ? <EmptyState icon="leave" kicker="No leave requests" text="Nobody at this outlet has asked for leave." /> : (
            <ul className="list">
              {leaves.map((l, i) => {
                const m = who(l.memberId);
                return (
                  <li key={l.id} className="row">
                    {m ? <Avatar name={m.name} index={i} /> : null}
                    <span className="flex flex-[1_1_200px] flex-col gap-[3px]"><b className="text-row">{m?.name}</b><span className="meta">{l.dates} · {l.reason}</span></span>
                    <LeaveStatusChip status={l.status} />
                    {l.status === "Pending" ? (
                      <div className="flex flex-wrap gap-2">
                        <Button small icon="check" onClick={() => { dispatch({ type: "setLeave", id: l.id, status: "Approved" }); toast("Leave approved", m?.name); }}>Approve</Button>
                        <Button small variant="danger" onClick={() => { dispatch({ type: "setLeave", id: l.id, status: "Declined" }); toast("Leave declined", m?.name); }}>Decline</Button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )
        ) : null}
      </section>
      {creating ? <TicketDialog outletId={outlet.id} onClose={() => setCreating(false)} /> : null}
    </PortalPage>
  );
}
