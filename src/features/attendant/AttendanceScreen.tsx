"use client";

import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/States";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { useApp } from "@/state/AppStore";

const time = (d: Date) => d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s/g, " ").toLowerCase();
const day = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default function AttendanceScreen() {
  const { state, dispatch, toast } = useApp();
  const loading = useSimulatedLoad(450);
  const on = state.clockedInAt !== null;

  const toggle = () => {
    const now = new Date();
    if (on) {
      dispatch({ type: "clockOut", time: time(now), day: day(now), hours: "Today" });
      toast("Clocked out", `${time(now)} · visible to your manager`);
    } else {
      dispatch({ type: "clockIn", time: time(now) });
      toast("Clocked in", `${time(now)} · City Outlet`);
    }
  };

  return (
    <>
      <div className="rise stack g6">
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.025em", fontWeight: 600 }}>Attendance</h1>
        <p className="lead" style={{ fontSize: 14 }}>Clock in when your shift starts and out when it ends.</p>
      </div>
      {loading ? <Skeleton rows={3} height={90} /> : (
        <>
          <section className="glass stack g12" style={{ borderRadius: 22, padding: 18 }} aria-label="Today">
            <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <span className="kicker">Today</span>
              <Chip tone={on ? "t" : "s"} dot={on}>{on ? "On shift" : "Off shift"}</Chip>
            </div>
            <span style={{ font: "600 34px/1 var(--font-display)", letterSpacing: "-.03em", color: "var(--strong)" }}>{on ? `In at ${state.clockedInAt}` : "Not clocked in"}</span>
            <span className="meta">City Outlet · shift 2:00 pm – 10:00 pm</span>
          </section>
          <button type="button" className="cta" onClick={toggle}><Icon name="clock" size={18} />{on ? "Clock out" : "Clock in"}</button>
          <section className="stack g10" aria-label="Recent days">
            <span className="kicker">Recent days</span>
            <ul className="list">
              {state.attendance.map((a, i) => (
                <li key={`${a.day}-${i}`} className="row" style={{ justifyContent: "space-between" }}>
                  <span className="stack" style={{ gap: 3 }}><b style={{ fontSize: 14.5 }}>{a.day}</b><span className="meta">{a.in} – {a.out}</span></span>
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
