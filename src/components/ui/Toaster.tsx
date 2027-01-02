"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "@/state/AppStore";
import { Icon } from "./Icon";

function ToastItem({ id, title, note, tone }: { id: number; title: string; note?: string; tone?: "ok" | "bad" }) {
  const { dispatch } = useApp();
  useEffect(() => {
    const t = setTimeout(() => dispatch({ type: "dismissToast", id }), 2400);
    return () => clearTimeout(t);
  }, [id, dispatch]);
  const bad = tone === "bad";
  return (
    <div className="glass2 toast" role={bad ? "alert" : "status"} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: "var(--r-inner)" }}>
      <span style={{ display: "grid", placeItems: "center", width: 30, height: 30, borderRadius: "50%", background: bad ? "var(--r-bg)" : "var(--t-bg)", color: bad ? "var(--bad)" : "var(--ok)", flex: "none" }}>
        <Icon name={bad ? "alert" : "check"} size={16} />
      </span>
      <span className="stack" style={{ gap: 3 }}>
        <span style={{ fontWeight: 600, fontSize: 14 }}>{title}</span>
        {note ? <span style={{ fontSize: 12.5, color: "var(--muted)" }}>{note}</span> : null}
      </span>
    </div>
  );
}

export function Toaster() {
  const { state } = useApp();
  const pathname = usePathname();
  const isAttendant = pathname?.startsWith("/attendant");
  return (
    <div
      className={isAttendant ? "toaster toaster-attendant" : "toaster"}
      aria-live="polite"
    >
      {state.toasts.map((t) => <ToastItem key={t.id} {...t} />)}
    </div>
  );
}
