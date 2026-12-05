"use client";

import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { Skeleton } from "@/components/ui/States";
import { useSimulatedLoad } from "@/hooks/useSimulatedLoad";
import { useApp } from "@/state/AppStore";
import { ScreenTitle } from "./ScreenTitle";

export function ChecklistScreen() {
  const { state, dispatch, toast } = useApp();
  const loading = useSimulatedLoad("attendant-checklist", 450);
  const done = state.checklist.filter((c) => c.done).length;
  const total = state.checklist.length;
  const complete = done === total;
  return (
    <>
      <ScreenTitle title="Shift checklist" lead="Check each item as you finish it. Your manager can see progress." />
      {loading ? <Skeleton rows={4} height={72} /> : (
        <>
          <div className="glass flex flex-col gap-2.5 rounded-inner p-4">
            <span className="flex flex-wrap justify-between text-ui"><b>{done} of {total} done</b><span className="meta">{complete ? "All done" : `${total - done} to go`}</span></span>
            <Progress pct={total ? (done / total) * 100 : 0} tone={complete ? "ok" : "accent"} />
          </div>
          <ul className="list" aria-label="Checklist items">
            {state.checklist.map((c) => (
              <li key={c.id}>
                <button type="button" className="glass check-item" aria-pressed={c.done} onClick={() => dispatch({ type: "toggleCheck", id: c.id })}>
                  <span className="check-box">{c.done ? <Icon name="check" size={16} /> : null}</span>
                  <span className="flex flex-col gap-[3px]">
                    <span className="check-label text-body font-semibold">{c.label}</span>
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
