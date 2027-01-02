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
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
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
      <button type="button" className="iconbtn" aria-label="Notifications" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="bell" size={18} />
      </button>
      {open ? (
        <div className="popover" role="dialog" aria-label="Notifications">
          <span className="kicker">Notifications</span>
          <p className="lead lead-sm">No notifications yet.</p>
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

