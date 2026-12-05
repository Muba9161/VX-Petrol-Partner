"use client";

import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { Skeleton } from "@/components/ui/States";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { useApp } from "@/state/AppStore";

export default function ChecklistScreen() {
  const { state, dispatch, toast } = useApp();
  const loading = useSimulatedLoad(450);
  const done = state.checklist.filter((c) => c.done).length;
  const total = state.checklist.length;
  const complete = done === total;
  return (
    <>
      <div className="rise stack g6">
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.025em", fontWeight: 600 }}>Shift checklist</h1>
        <p className="lead" style={{ fontSize: 14 }}>Check each item as you finish it. Your manager can see progress.</p>
      </div>
      {loading ? <Skeleton rows={4} height={72} /> : (
        <>
          <div className="glass stack g10" style={{ borderRadius: 22, padding: 16 }}>
            <span className="wrap" style={{ justifyContent: "space-between", fontSize: 14 }}><b>{done} of {total} done</b><span className="meta">{complete ? "All done" : `${total - done} to go`}</span></span>
            <Progress pct={(done / total) * 100} tone={complete ? "var(--ok)" : "var(--accent)"} />
          </div>
          <ul className="list" aria-label="Checklist items">
            {state.checklist.map((c) => (
              <li key={c.id}>
                <button type="button" className="glass" aria-pressed={c.done} onClick={() => dispatch({ type: "toggleCheck", id: c.id })} style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 64, padding: "12px 14px", borderRadius: 20, textAlign: "left", cursor: "pointer", color: "var(--text)", border: c.done ? "1px solid var(--t-b)" : undefined }}>
                  <span style={{ display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: "50%", flex: "none", border: "1.5px solid var(--ghost-b)", background: c.done ? "var(--ok)" : "transparent", color: "var(--on-accent)" }}>{c.done ? <Icon name="check" size={16} /> : null}</span>
                  <span className="stack" style={{ gap: 3 }}>
                    <span style={{ fontWeight: 600, fontSize: 15, textDecoration: c.done ? "line-through" : "none", opacity: c.done ? 0.75 : 1 }}>{c.label}</span>
                    <span className="meta">{c.hint}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="cta" disabled={!complete} onClick={() => { toast("Checklist submitted", "Saved just now · visible to your manager"); dispatch({ type: "resetChecklist" }); }}>
            <Icon name="check" size={18} />{complete ? "Submit checklist" : `Finish ${total - done} more to submit`}
          </button>
        </>
      )}
    </>
  );
}
