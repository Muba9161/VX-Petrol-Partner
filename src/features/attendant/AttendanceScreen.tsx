"use client";

import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/States";
import { ATTENDANT } from "@/data/session";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { formatDate, formatDuration, formatTime, timeOnDay } from "@/lib/datetime";
import { useApp } from "@/state/AppStore";
import { ScreenTitle } from "./ScreenTitle";

export function AttendanceScreen() {
  const { state, dispatch, toast } = useApp();
  const loading = useSimulatedLoad("attendant-attendance", 450);
  const on = state.clockedInAt !== null;
  const outletLabel = state.outlets.find((o) => o.id === ATTENDANT.outletId)?.label ?? "";

  const toggle = () => {
    const now = new Date();
    const time = formatTime(now);
    if (state.clockedInAt !== null) {
      const since = timeOnDay(state.clockedInAt, now);
      dispatch({ type: "clockOut", time, day: formatDate(now), hours: since ? formatDuration(since, now) : "—" });
      toast("Clocked out", `${time} · visible to your manager`);
    } else {
      dispatch({ type: "clockIn", time });
      toast("Clocked in", `${time} · ${outletLabel}`);
    }
  };

  return (
    <>
      <ScreenTitle title="Attendance" lead="Clock in when your shift starts and out when it ends." />
      {loading ? <Skeleton rows={3} height={90} /> : (
        <>
          <section className="glass flex flex-col gap-3 rounded-inner p-4.5" aria-label="Today">
            <div className="flex flex-wrap items-center justify-between">
              <span className="kicker">Today</span>
              <Chip tone={on ? "t" : "s"} dot={on}>{on ? "On shift" : "Off shift"}</Chip>
            </div>
            <span className="figure text-fig-lg tracking-display">{on ? `In at ${state.clockedInAt}` : "Not clocked in"}</span>
            <span className="meta">{outletLabel} · shift {ATTENDANT.shift}</span>
          </section>
          <button type="button" className="cta" onClick={toggle}><Icon name="clock" size={18} />{on ? "Clock out" : "Clock in"}</button>
          <section className="flex flex-col gap-2.5" aria-label="Recent days">
            <span className="kicker">Recent days</span>
            <ul className="list">
              {state.attendance.map((a, i) => (
                <li key={`${a.day}-${i}`} className="row justify-between">
                  <span className="flex flex-col gap-[3px]"><b className="text-row">{a.day}</b><span className="meta">{a.in} – {a.out}</span></span>
                  <Chip tone="s">{a.hours}</Chip>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
