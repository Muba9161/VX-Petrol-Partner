"use client";

import { useState, type FormEvent } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/States";
import { Modal } from "@/components/ui/Modal";
import { TextArea, TextField } from "@/components/ui/Fields";
import { Tabs } from "@/components/ui/Tabs";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import type { LeaveStatus, Ticket, TicketStatus } from "@/types/domain";
import { PortalPage } from "../PortalPage";

type Tab = "maintenance" | "shifts" | "leave";
const STATUSES: TicketStatus[] = ["Open", "In progress", "Scheduled", "Closed"];
const TONE: Record<TicketStatus, "a" | "s" | "t"> = { Open: "a", "In progress": "a", Scheduled: "s", Closed: "t" };
const LEAVE_TONE: Record<LeaveStatus, "a" | "t" | "r"> = { Pending: "a", Approved: "t", Declined: "r" };

function TicketDialog({ outletId, onClose }: { outletId: string; onClose: () => void }) {
  const { dispatch, toast } = useActiveOutlet();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    const note = String(f.get("note") ?? "").trim();
    const errs: Record<string, string> = {};
    if (title.length < 3) errs.title = "Describe what needs attention.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const ticket: Ticket = { id: `t${Date.now()}`, outletId, title, note: note || "Reported by Arjun R.", status: "Open" };
    dispatch({ type: "addTicket", ticket });
    toast("Ticket opened", title);
    onClose();
  };
  return (
    <Modal title="New maintenance ticket" onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack g14">
        <TextField label="What needs attention?" name="title" placeholder="e.g. Dispenser 3 · hose crack" error={errors.title} />
        <TextArea label="Details" name="note" placeholder="Optional notes for the team" />
        <div className="wrap g10" style={{ justifyContent: "flex-end" }}><Button onClick={onClose}>Cancel</Button><Button variant="primary" type="submit">Open ticket</Button></div>
      </form>
    </Modal>
  );
}

export default function OperationsPage() {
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
    <PortalPage kicker="Operations" title="Run the outlet" summary={`${outlet.name}. Shifts, attendance, leave and the equipment log in one place.`}
      actions={tab === "maintenance" ? <Button icon="plus" onClick={() => setCreating(true)}>New ticket</Button> : null}>
      <section className="glass tile" aria-label="Operations">
        <Tabs label="Operations sections" value={tab} onChange={setTab} tabs={[{ id: "maintenance", label: "Maintenance" }, { id: "shifts", label: "Shifts & attendance" }, { id: "leave", label: "Leave" }]} />

        {tab === "maintenance" ? (
          <>
            <Tabs label="Filter tickets" value={status} onChange={setStatus} tabs={[{ id: "all", label: "All" }, ...STATUSES.map((s) => ({ id: s, label: s }))]} />
            {tickets.length === 0 ? <EmptyState icon="wrench" kicker="No tickets" text="No maintenance tickets match this view." action={<Button variant="primary" icon="plus" onClick={() => setCreating(true)}>New ticket</Button>} /> : (
              <ul className="tri list" style={{ display: "grid" }}>
                {tickets.map((t) => (
                  <li key={t.id} className="cell">
                    <span className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}><b style={{ fontSize: 14.5 }}>{t.title}</b><Chip tone={TONE[t.status]}>{t.status}</Chip></span>
                    <span className="meta">{t.note}</span>
                    <select className="input select" style={{ height: 40 }} aria-label={`Status for ${t.title}`} value={t.status} onChange={(e) => { dispatch({ type: "setTicket", id: t.id, status: e.target.value as TicketStatus }); toast("Ticket updated", `${t.title} · ${e.target.value}`); }}>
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
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Person</th><th>Day</th><th>Shift</th><th>Attendance</th></tr></thead>
              <tbody>{shifts.map((s, i) => { const m = who(s.memberId); return m ? (
                <tr key={s.id}><td><span style={{ display: "flex", alignItems: "center", gap: 12 }}><Avatar name={m.name} index={i} /><span className="stack" style={{ gap: 2 }}><b>{m.name}</b><span className="meta">{m.role}</span></span></span></td>
                  <td>{s.day}</td><td>{s.time}</td>
                  <td>{s.day === "Today" ? <Chip tone={m.state === "on-shift" ? "t" : "s"} dot={m.state === "on-shift"}>{m.state === "on-shift" ? m.since : "Not clocked in"}</Chip> : <Chip tone="s">Scheduled</Chip>}</td></tr>
              ) : null; })}</tbody>
            </table></div>
          )
        ) : null}

        {tab === "leave" ? (
          leaves.length === 0 ? <EmptyState icon="leave" kicker="No leave requests" text="Nobody at this outlet has asked for leave." /> : (
            <ul className="list">
              {leaves.map((l, i) => { const m = who(l.memberId); return (
                <li key={l.id} className="row">
                  {m ? <Avatar name={m.name} index={i} /> : null}
                  <span className="stack" style={{ flex: "1 1 200px", gap: 3 }}><b style={{ fontSize: 14.5 }}>{m?.name}</b><span className="meta">{l.dates} · {l.reason}</span></span>
                  <Chip tone={LEAVE_TONE[l.status]}>{l.status}</Chip>
                  {l.status === "Pending" ? <div className="wrap g8"><Button small icon="check" onClick={() => { dispatch({ type: "setLeave", id: l.id, status: "Approved" }); toast("Leave approved", m?.name); }}>Approve</Button><Button small variant="danger" onClick={() => { dispatch({ type: "setLeave", id: l.id, status: "Declined" }); toast("Leave declined", m?.name); }}>Decline</Button></div> : null}
                </li>
              ); })}
            </ul>
          )
        ) : null}
      </section>
      {creating ? <TicketDialog outletId={outlet.id} onClose={() => setCreating(false)} /> : null}
    </PortalPage>
  );
}
