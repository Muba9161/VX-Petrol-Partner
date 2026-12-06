"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { SelectField, TextArea, TextField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { ApiClientError } from "@/lib/api/client";
import {
  createTicketApi,
  decideLeaveApi,
  listAttendanceApi,
  listEquipmentApi,
  listLeavesApi,
  listShiftsApi,
  listTicketsApi,
  updateTicketApi,
  type AttendanceLogDto,
  type EquipmentDto,
  type LeaveDto,
  type ShiftDto,
  type TicketDto,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/api/operations.api";
import { listTeamApi, type TeamMemberDto } from "@/lib/api/team.api";
import { PortalPage } from "../PortalPage";
import { EquipmentPanel } from "./EquipmentPanel";
import { ShiftDialog } from "./ShiftDialog";

type Tab = "maintenance" | "equipment" | "shifts" | "leave";

const TICKET_STATUSES: { value: TicketStatus; label: string; tone: "a" | "s" | "t" }[] = [
  { value: "open", label: "Open", tone: "a" },
  { value: "in_progress", label: "In progress", tone: "a" },
  { value: "resolved", label: "Resolved", tone: "t" },
];

const LEAVE_TONE: Record<LeaveDto["status"], "a" | "t" | "r"> = {
  pending: "a",
  approved: "t",
  declined: "r",
};

function TicketDialog({
  outletId,
  equipment,
  onClose,
  onCreated,
}: {
  outletId: string;
  equipment: EquipmentDto[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { toast } = useAppToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Record<string, string> = {};
    if (v("title").length < 3) errs.title = "Describe what needs attention.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      await createTicketApi(outletId, {
        title: v("title"),
        description: v("description"),
        priority: v("priority") as TicketPriority,
        equipmentId: v("equipmentId") || null,
      });
      toast("Ticket opened", v("title"));
      onCreated();
      onClose();
    } catch (err) {
      setErrors({
        _form: err instanceof ApiClientError ? err.message : "Could not open ticket.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="New maintenance ticket" onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack g14">
        {errors._form ? <span className="errtext" role="alert">{errors._form}</span> : null}
        <TextField
          label="What needs attention?"
          name="title"
          placeholder="e.g. Dispenser 3 · hose crack"
          error={errors.title}
        />
        <div className="duo" style={{ gap: 12 }}>
          <SelectField label="Priority" name="priority" defaultValue="medium">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </SelectField>
          <SelectField label="Equipment (optional)" name="equipmentId" defaultValue="">
            <option value="">General outlet</option>
            {equipment.map((eq) => (
              <option key={eq.id} value={eq.id}>
                {eq.name}
              </option>
            ))}
          </SelectField>
        </div>
        <TextArea label="Details" name="description" placeholder="Notes for technician or manager" />
        <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" busy={busy}>
            Open ticket
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function useAppToast() {
  return useActiveOutlet();
}

export default function OperationsPage() {
  const { hasOutlet, outlet, toast } = useActiveOutlet();
  const [tab, setTab] = useState<Tab>("maintenance");
  const [statusFilter, setStatusFilter] = useState<"all" | TicketStatus>("all");
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [schedulingShift, setSchedulingShift] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tickets, setTickets] = useState<TicketDto[]>([]);
  const [equipment, setEquipment] = useState<EquipmentDto[]>([]);
  const [shifts, setShifts] = useState<ShiftDto[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLogDto[]>([]);
  const [leaves, setLeaves] = useState<LeaveDto[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMemberDto[]>([]);

  const loadAll = useCallback(async (outletId: string) => {
    const [tRes, eqRes, shRes, attRes, lvRes] = await Promise.all([
      listTicketsApi(outletId).catch(() => []),
      listEquipmentApi(outletId).catch(() => []),
      listShiftsApi(outletId).catch(() => []),
      listAttendanceApi(outletId).catch(() => ({ activeLog: null, logs: [] })),
      listLeavesApi(outletId).catch(() => []),
    ]);
    setTickets(tRes);
    setEquipment(eqRes);
    setShifts(shRes);
    setAttendanceLogs(attRes.logs);
    setLeaves(lvRes);

    const teamRes = await listTeamApi().catch(() => null);
    if (teamRes) {
      setTeamMembers(
        teamRes.members.filter(
          (m) => m.status === "active" && (m.outletId === null || m.outletId === outletId),
        ),
      );
    }
  }, []);

  useEffect(() => {
    if (!hasOutlet || !outlet.id) return;
    let active = true;
    const t = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      loadAll(outlet.id)
        .catch((err) => {
          if (active) {
            setError(err instanceof ApiClientError ? err.message : "Could not load operations.");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [hasOutlet, outlet.id, loadAll]);

  const refresh = () => {
    if (!outlet.id) return;
    setLoading(true);
    setError(null);
    loadAll(outlet.id)
      .catch((err) => {
        setError(err instanceof ApiClientError ? err.message : "Could not load operations.");
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const handleTicketStatus = async (t: TicketDto, nextStatus: TicketStatus) => {
    try {
      await updateTicketApi(outlet.id, t.id, { status: nextStatus });
      setTickets((prev) =>
        prev.map((x) => (x.id === t.id ? { ...x, status: nextStatus } : x)),
      );
      toast("Ticket updated", `${t.title} · ${nextStatus.replace("_", " ")}`);
    } catch (err) {
      toast(
        "Update failed",
        err instanceof ApiClientError ? err.message : "Could not update ticket.",
        "bad",
      );
    }
  };

  const handleLeaveDecision = async (leave: LeaveDto, decision: "approved" | "declined") => {
    try {
      await decideLeaveApi(outlet.id, leave.id, decision);
      setLeaves((prev) =>
        prev.map((l) => (l.id === leave.id ? { ...l, status: decision } : l)),
      );
      toast(decision === "approved" ? "Leave approved" : "Leave declined", leave.userName);
    } catch (err) {
      toast(
        "Decision failed",
        err instanceof ApiClientError ? err.message : "Could not update leave request.",
        "bad",
      );
    }
  };

  const filteredTickets = tickets.filter(
    (t) => statusFilter === "all" || t.status === statusFilter,
  );

  return (
    <PortalPage
      kicker="Operations"
      title="Run the outlet"
      summary={`${outlet.name}. Shifts, attendance, leave, equipment and maintenance in one place.`}
      actions={
        tab === "maintenance" && hasOutlet ? (
          <Button icon="plus" onClick={() => setCreatingTicket(true)}>
            New ticket
          </Button>
        ) : tab === "shifts" && hasOutlet && teamMembers.length > 0 ? (
          <Button icon="plus" onClick={() => setSchedulingShift(true)}>
            Schedule shift
          </Button>
        ) : null
      }
      onRetry={refresh}
    >
      {loading ? (
        <Skeleton rows={4} height={68} />
      ) : error ? (
        <ErrorState text={error} onRetry={refresh} />
      ) : (
        <section className="glass tile" aria-label="Operations">
          <Tabs
            label="Operations sections"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "maintenance", label: "Maintenance" },
              { id: "equipment", label: "Equipment" },
              { id: "shifts", label: "Shifts & attendance" },
              { id: "leave", label: "Leave" },
            ]}
          />

          {tab === "maintenance" ? (
            <>
              <Tabs
                label="Filter tickets"
                value={statusFilter}
                onChange={setStatusFilter}
                tabs={[
                  { id: "all", label: "All" },
                  ...TICKET_STATUSES.map((s) => ({ id: s.value, label: s.label })),
                ]}
              />
              {filteredTickets.length === 0 ? (
                <EmptyState
                  icon="wrench"
                  kicker="No tickets"
                  text="No maintenance tickets match this view."
                  action={
                    <Button variant="primary" icon="plus" onClick={() => setCreatingTicket(true)}>
                      New ticket
                    </Button>
                  }
                />
              ) : (
                <ul className="tri list" style={{ display: "grid" }}>
                  {filteredTickets.map((t) => {
                    const statusMeta = TICKET_STATUSES.find((s) => s.value === t.status)!;
                    return (
                      <li key={t.id} className="cell">
                        <span className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                          <b style={{ fontSize: 14.5 }}>{t.title}</b>
                          <Chip tone={statusMeta.tone}>{statusMeta.label}</Chip>
                        </span>
                        <span className="meta">
                          {t.priority.toUpperCase()}
                          {t.equipmentName ? ` · ${t.equipmentName}` : ""} · by {t.reporterName}
                        </span>
                        {t.description ? <span className="meta">{t.description}</span> : null}
                        <select
                          className="input select"
                          style={{ height: 40 }}
                          aria-label={`Status for ${t.title}`}
                          value={t.status}
                          onChange={(e) => handleTicketStatus(t, e.target.value as TicketStatus)}
                        >
                          {TICKET_STATUSES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          ) : null}

          {tab === "equipment" ? (
            <EquipmentPanel outletId={outlet.id} equipment={equipment} onChanged={refresh} />
          ) : null}

          {tab === "shifts" ? (
            <div className="stack g16">
              {shifts.length === 0 ? (
                <EmptyState icon="clock" kicker="No shifts" text="No shifts scheduled yet for this outlet." />
              ) : (
                <div className="tbl-wrap">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Staff</th>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Role</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shifts.map((s, i) => (
                        <tr key={s.id}>
                          <td>
                            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <Avatar name={s.userName} index={i} />
                              <b>{s.userName}</b>
                            </span>
                          </td>
                          <td>{s.shiftDate}</td>
                          <td>
                            {s.startTime} – {s.endTime}
                          </td>
                          <td>{s.roleLabel}</td>
                          <td>
                            <Chip tone={s.status === "completed" ? "t" : s.status === "active" ? "a" : "s"}>
                              {s.status}
                            </Chip>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="stack g8">
                <span className="kicker">Recent clock-ins</span>
                {attendanceLogs.length === 0 ? (
                  <p className="meta" style={{ margin: 0 }}>No attendance logs recorded yet.</p>
                ) : (
                  <div className="tbl-wrap">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Person</th>
                          <th>Date</th>
                          <th>In / Out</th>
                          <th>Duration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendanceLogs.map((a) => (
                          <tr key={a.id}>
                            <td><b>{a.userName}</b></td>
                            <td>{a.dayLabel}</td>
                            <td>
                              {a.clockInLabel} – {a.clockOutLabel ?? "On shift"}
                            </td>
                            <td>
                              <Chip tone={a.clockOutAt ? "s" : "t"} dot={!a.clockOutAt}>
                                {a.durationLabel}
                              </Chip>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {tab === "leave" ? (
            leaves.length === 0 ? (
              <EmptyState
                icon="leave"
                kicker="No leave requests"
                text="Nobody at this outlet has asked for leave."
              />
            ) : (
              <ul className="list">
                {leaves.map((l, i) => (
                  <li key={l.id} className="row">
                    <Avatar name={l.userName} index={i} />
                    <span className="stack" style={{ flex: "1 1 200px", gap: 3 }}>
                      <b style={{ fontSize: 14.5 }}>
                        {l.userName} · {l.leaveType}
                      </b>
                      <span className="meta">
                        {l.startDate} to {l.endDate} · {l.reason}
                      </span>
                    </span>
                    <Chip tone={LEAVE_TONE[l.status]}>
                      {l.status.charAt(0).toUpperCase() + l.status.slice(1)}
                    </Chip>
                    {l.status === "pending" ? (
                      <div className="wrap g8">
                        <Button
                          small
                          icon="check"
                          onClick={() => handleLeaveDecision(l, "approved")}
                        >
                          Approve
                        </Button>
                        <Button
                          small
                          variant="danger"
                          onClick={() => handleLeaveDecision(l, "declined")}
                        >
                          Decline
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </section>
      )}

      {creatingTicket ? (
        <TicketDialog
          outletId={outlet.id}
          equipment={equipment}
          onClose={() => setCreatingTicket(false)}
          onCreated={refresh}
        />
      ) : null}

      {schedulingShift ? (
        <ShiftDialog
          outletId={outlet.id}
          members={teamMembers}
          onClose={() => setSchedulingShift(false)}
          onCreated={refresh}
        />
      ) : null}
    </PortalPage>
  );
}
