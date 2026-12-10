"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { SelectField, TextArea, TextField } from "@/components/ui/Fields";
import { Icon } from "@/components/ui/Icon";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { ApiClientError } from "@/lib/api/client";
import {
  clockInApi,
  clockOutApi,
  createLeaveApi,
  listAttendanceApi,
  listLeavesApi,
  type AttendanceLogDto,
  type LeaveDto,
} from "@/lib/api/operations.api";

export default function AttendanceScreen() {
  const { hasOutlet, outlet, dispatch, toast } = useActiveOutlet();
  const [activeLog, setActiveLog] = useState<{ id: string; clockInLabel: string } | null>(null);
  const [logs, setLogs] = useState<AttendanceLogDto[]>([]);
  const [leaves, setLeaves] = useState<LeaveDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [requestingLeave, setRequestingLeave] = useState(false);
  const [leaveError, setLeaveError] = useState("");

  const loadData = useCallback(async (outletId: string) => {
    const [att, lv] = await Promise.all([
      listAttendanceApi(outletId),
      listLeavesApi(outletId).catch(() => []),
    ]);
    setActiveLog(att.activeLog);
    setLogs(att.logs);
    setLeaves(lv);
    if (att.activeLog) {
      dispatch({ type: "clockIn", time: att.activeLog.clockInLabel });
    }
  }, [dispatch]);

  useEffect(() => {
    if (!hasOutlet || !outlet.id) return;
    let active = true;
    const t = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      loadData(outlet.id)
        .catch((err) => {
          if (active) {
            setError(err instanceof ApiClientError ? err.message : "Could not load attendance.");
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
  }, [hasOutlet, outlet.id, loadData]);

  const toggleClock = async () => {
    if (busy || !hasOutlet) return;
    setBusy(true);
    try {
      if (activeLog) {
        const res = await clockOutApi(outlet.id);
        dispatch({
          type: "clockOut",
          time: activeLog.clockInLabel,
          day: "Today",
          hours: res.durationLabel,
        });
        toast("Clocked out", `${res.durationLabel} · visible to your manager`);
      } else {
        const res = await clockInApi(outlet.id);
        dispatch({ type: "clockIn", time: res.clockInLabel });
        toast("Clocked in", `${res.clockInLabel} · ${outlet.label}`);
      }
      await loadData(outlet.id);
    } catch (err) {
      toast(
        "Attendance update failed",
        err instanceof ApiClientError ? err.message : "Please try again.",
        "bad",
      );
    } finally {
      setBusy(false);
    }
  };

  const submitLeave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLeaveError("");
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    if (v("reason").length < 3) {
      setLeaveError("Enter a brief reason.");
      return;
    }

    setBusy(true);
    try {
      await createLeaveApi(outlet.id, {
        leaveType: v("leaveType") as LeaveDto["leaveType"],
        startDate: v("startDate"),
        endDate: v("endDate"),
        reason: v("reason"),
      });
      toast("Leave requested", "Sent to your outlet manager.");
      setRequestingLeave(false);
      await loadData(outlet.id);
    } catch (err) {
      setLeaveError(err instanceof ApiClientError ? err.message : "Could not submit leave request.");
    } finally {
      setBusy(false);
    }
  };

  const [todayIst] = useState(() =>
    new Date(Date.now() + (5 * 60 + 30) * 60 * 1000).toISOString().slice(0, 10),
  );
  const on = activeLog !== null;

  return (
    <>
      <div className="rise stack g6">
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.025em", fontWeight: 600 }}>
          Attendance
        </h1>
        <p className="lead" style={{ fontSize: 14 }}>
          Clock in when your shift starts and out when it ends.
        </p>
      </div>

      {!hasOutlet ? (
        <EmptyState icon="clock" kicker="No outlet" text="Ask your outlet owner to assign you to a station." />
      ) : loading ? (
        <Skeleton rows={3} height={90} />
      ) : error ? (
        <ErrorState text={error} onRetry={() => loadData(outlet.id)} />
      ) : (
        <>
          <section className="glass stack g12" style={{ borderRadius: 22, padding: 18 }} aria-label="Today">
            <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker">Current shift</span>
              <Chip tone={on ? "t" : "s"} dot={on}>
                {on ? "On shift" : "Off shift"}
              </Chip>
            </div>
            <span style={{ font: "600 34px/1 var(--font-display)", letterSpacing: "-.03em", color: "var(--strong)" }}>
              {on ? `In at ${activeLog.clockInLabel}` : "Not clocked in"}
            </span>
            <span className="meta">
              {outlet.label} · {outlet.hours}
            </span>
          </section>

          <button type="button" className="cta" onClick={toggleClock} disabled={busy}>
            <Icon name="clock" size={18} />
            {busy ? "Saving…" : on ? "Clock out" : "Clock in"}
          </button>

          <Button onClick={() => setRequestingLeave(true)}>Request leave</Button>

          <section className="stack g10" aria-label="Recent days">
            <span className="kicker">Recent shifts</span>
            {logs.length === 0 ? (
              <p className="meta" style={{ margin: 0 }}>No clock-in logs recorded yet.</p>
            ) : (
              <ul className="list">
                {logs.slice(0, 7).map((a) => (
                  <li key={a.id} className="row" style={{ justifyContent: "space-between" }}>
                    <span className="stack" style={{ gap: 3 }}>
                      <b style={{ fontSize: 14.5 }}>{a.dayLabel}</b>
                      <span className="meta">
                        {a.clockInLabel} – {a.clockOutLabel ?? "Active"}
                      </span>
                    </span>
                    <Chip tone={a.clockOutAt ? "s" : "t"}>{a.durationLabel}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {leaves.length > 0 ? (
            <section className="stack g10" aria-label="Your leave requests">
              <span className="kicker">Leave requests</span>
              <ul className="list">
                {leaves.slice(0, 4).map((l) => (
                  <li key={l.id} className="row" style={{ justifyContent: "space-between" }}>
                    <span className="stack" style={{ gap: 2 }}>
                      <b style={{ fontSize: 14 }}>{l.leaveType}</b>
                      <span className="meta">
                        {l.startDate} to {l.endDate}
                      </span>
                    </span>
                    <Chip tone={l.status === "approved" ? "t" : l.status === "declined" ? "r" : "a"}>
                      {l.status}
                    </Chip>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      {requestingLeave ? (
        <Modal title="Request leave" onClose={() => setRequestingLeave(false)}>
          <form onSubmit={submitLeave} noValidate className="stack g14">
            <SelectField label="Leave type" name="leaveType" defaultValue="casual">
              <option value="casual">Casual</option>
              <option value="sick">Sick</option>
              <option value="emergency">Emergency</option>
              <option value="unpaid">Unpaid</option>
            </SelectField>
            <div className="duo" style={{ gap: 12 }}>
              <TextField label="From" name="startDate" type="date" defaultValue={todayIst} />
              <TextField label="To" name="endDate" type="date" defaultValue={todayIst} />
            </div>
            <TextArea
              label="Reason"
              name="reason"
              placeholder="Brief reason for your manager"
              error={leaveError || undefined}
            />
            <div className="wrap g10" style={{ justifyContent: "flex-end" }}>
              <Button onClick={() => setRequestingLeave(false)} disabled={busy}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" busy={busy}>
                Send request
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}
