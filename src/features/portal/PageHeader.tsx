"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { Icon } from "@/components/ui/Icon";
import { Tabs } from "@/components/ui/Tabs";
import { useApp } from "@/state/AppStore";
import { OutletFormDialog } from "./outlets/OutletFormDialog";

export function OutletSwitcher() {
  const { state, dispatch } = useApp();
  return (
    <Tabs
      glass
      label="Choose outlet"
      tabs={state.outlets.map((o) => ({ id: o.id, label: o.label }))}
      value={state.activeOutlet}
      onChange={(id) => dispatch({ type: "setOutlet", id })}
    />
  );
}

function NotificationBell() {
  const { state, dispatch } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = state.notices.filter((n) => !n.read).length;
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button type="button" className="iconbtn" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="bell" size={18} />
        {unread > 0 ? <span style={{ position: "absolute", top: 10, right: 11, width: 8, height: 8, borderRadius: "50%", background: "var(--accent)", border: "2px solid var(--ring)" }} /> : null}
      </button>
      {open ? (
        <div className="popover" role="dialog" aria-label="Notifications">
          <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <span className="kicker">Notifications</span>
            <button type="button" className="textbtn" style={{ minHeight: 32 }} onClick={() => dispatch({ type: "readAllNotices" })} disabled={unread === 0}>Mark all read</button>
          </div>
          <ul className="list g8">
            {state.notices.map((n) => (
              <li key={n.id}>
                <button type="button" className="row" style={{ width: "100%", textAlign: "left", cursor: "pointer", color: "inherit", flexWrap: "nowrap", alignItems: "flex-start" }} onClick={() => dispatch({ type: "readNotice", id: n.id })}>
                  <span className="dot" style={{ marginTop: 6, background: n.read ? "var(--unk)" : "var(--accent)" }} aria-hidden="true" />
                  <span className="stack" style={{ gap: 3 }}>
                    <span style={{ fontWeight: n.read ? 500 : 600, fontSize: 14 }}>{n.title}{n.read ? "" : " (unread)"}</span>
                    <span className="meta">{n.note}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function PageHeader({ kicker, title, summary, outlets = true, actions }: {
  kicker: string; title: string; summary?: ReactNode; outlets?: boolean; actions?: ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <header className="page-head">
      <div className="rise stack g8">
        <span className="kicker">{kicker}</span>
        <h1 className="page-title">{title}</h1>
        {summary ? <p className="lead" style={{ fontSize: 15 }}>{summary}</p> : null}
      </div>
      <div className="wrap" style={{ alignItems: "center", gap: 10 }}>
        {outlets ? <OutletSwitcher /> : null}
        {actions}
        <ThemeToggle />
        <NotificationBell />
        <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>Add outlet</Button>
      </div>
      {adding ? <OutletFormDialog onClose={() => setAdding(false)} /> : null}
    </header>
  );
}

