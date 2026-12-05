"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { NotificationBell } from "./NotificationBell";
import { OutletSwitcher } from "./OutletSwitcher";
import { OutletFormDialog } from "./outlets";

export function PageHeader({ kicker, title, summary, outlets = true, actions }: {
  kicker: string; title: string; summary?: ReactNode; outlets?: boolean; actions?: ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <header className="page-head">
      <div className="rise flex flex-col gap-2">
        <span className="kicker">{kicker}</span>
        <h1 className="page-title">{title}</h1>
        {summary ? <p className="lead text-body">{summary}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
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
