"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Progress } from "@/components/ui/Progress";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useActiveOutlet } from "@/hooks/useActiveOutlet";
import { ApiClientError } from "@/lib/api/client";
import {
  getTodayChecklistApi,
  saveTodayChecklistApi,
  type ChecklistItemDto,
} from "@/lib/api/operations.api";

export default function ChecklistScreen() {
  const { hasOutlet, outlet, toast } = useActiveOutlet();
  const [items, setItems] = useState<ChecklistItemDto[]>([]);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadChecklist = useCallback(async (outletId: string) => {
    const res = await getTodayChecklistApi(outletId);
    setItems(res.items);
    setSubmittedAt(res.submittedAt);
  }, []);

  useEffect(() => {
    if (!hasOutlet || !outlet.id) return;
    let active = true;
    const t = setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      loadChecklist(outlet.id)
        .catch((err) => {
          if (active) {
            setError(err instanceof ApiClientError ? err.message : "Could not load checklist.");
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
  }, [hasOutlet, outlet.id, loadChecklist]);

  const toggleItem = async (id: string) => {
    if (submittedAt || saving) return;
    const next = items.map((c) =>
      c.id === id
        ? { ...c, checked: !c.checked, checkedAt: !c.checked ? new Date().toISOString() : null }
        : c,
    );
    setItems(next);
    try {
      await saveTodayChecklistApi(outlet.id, { items: next, submit: false });
    } catch (err) {
      setItems(items);
      toast(
        "Save failed",
        err instanceof ApiClientError ? err.message : "Could not save checklist item.",
        "bad",
      );
    }
  };

  const submitChecklist = async () => {
    if (saving || submittedAt) return;
    setSaving(true);
    try {
      const saved = await saveTodayChecklistApi(outlet.id, { items, submit: true });
      setItems(saved.items);
      setSubmittedAt(saved.submittedAt);
      toast("Checklist submitted", "Saved just now · visible to your manager");
    } catch (err) {
      toast(
        "Submit failed",
        err instanceof ApiClientError ? err.message : "Could not submit checklist.",
        "bad",
      );
    } finally {
      setSaving(false);
    }
  };

  const done = items.filter((c) => c.checked).length;
  const total = items.length;
  const complete = total > 0 && done === total;

  return (
    <>
      <div className="rise stack g6">
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.1, letterSpacing: "-.025em", fontWeight: 600 }}>
          Shift checklist
        </h1>
        <p className="lead" style={{ fontSize: 14 }}>
          {hasOutlet ? `${outlet.label} · check each item as you finish it.` : "No outlet assigned yet."}
        </p>
      </div>

      {!hasOutlet ? (
        <EmptyState icon="checklist" kicker="No outlet" text="Ask your outlet owner to assign you to a station." />
      ) : loading ? (
        <Skeleton rows={4} height={72} />
      ) : error ? (
        <ErrorState
          text={error}
          onRetry={() => {
            setLoading(true);
            setError(null);
            loadChecklist(outlet.id)
              .catch((err) => setError(err instanceof ApiClientError ? err.message : "Could not load checklist."))
              .finally(() => setLoading(false));
          }}
        />
      ) : (
        <>
          <div className="glass stack g10" style={{ borderRadius: "var(--r-inner)", padding: 16 }}>
            <span className="wrap" style={{ justifyContent: "space-between", fontSize: 14 }}>
              <b>
                {done} of {total} done
              </b>
              <span className="meta">
                {submittedAt ? "Submitted today" : complete ? "Ready to submit" : `${total - done} to go`}
              </span>
            </span>
            <Progress pct={total ? (done / total) * 100 : 0} tone={complete ? "var(--ok)" : "var(--accent)"} />
          </div>
          <ul className="list" aria-label="Checklist items">
            {items.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="glass"
                  aria-pressed={c.checked}
                  disabled={Boolean(submittedAt)}
                  onClick={() => toggleItem(c.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    width: "100%",
                    minHeight: 64,
                    padding: "12px 14px",
                    borderRadius: "var(--r-inner)",
                    textAlign: "left",
                    cursor: submittedAt ? "default" : "pointer",
                    color: "var(--text)",
                    border: c.checked ? "1px solid var(--t-b)" : undefined,
                  }}
                >
                  <span
                    style={{
                      display: "grid",
                      placeItems: "center",
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      flex: "none",
                      border: "1.5px solid var(--ghost-b)",
                      background: c.checked ? "var(--ok)" : "transparent",
                      color: "var(--on-accent)",
                    }}
                  >
                    {c.checked ? <Icon name="check" size={16} /> : null}
                  </span>
                  <span className="stack" style={{ gap: 3 }}>
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: 15,
                        textDecoration: c.checked ? "line-through" : "none",
                        opacity: c.checked ? 0.75 : 1,
                      }}
                    >
                      {c.label}
                    </span>
                    <span className="meta">{c.category}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="cta"
            disabled={!complete || Boolean(submittedAt) || saving}
            onClick={submitChecklist}
          >
            <Icon name="check" size={18} />
            {submittedAt
              ? "Checklist submitted for today"
              : saving
                ? "Submitting…"
                : complete
                  ? "Submit checklist"
                  : `Finish ${total - done} more to submit`}
          </button>
        </>
      )}
    </>
  );
}
