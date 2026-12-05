"use client";

import { useEffect } from "react";
import { useAppActions, useAppState } from "@/state/AppStore";
import type { Toast } from "@/types/domain";
import { Icon } from "./Icon";

const TOAST_MS = 2400;

function ToastItem({ id, title, note, tone }: Toast) {
  const { dispatch } = useAppActions();
  useEffect(() => {
    const t = setTimeout(() => dispatch({ type: "dismissToast", id }), TOAST_MS);
    return () => clearTimeout(t);
  }, [id, dispatch]);
  const bad = tone === "bad";
  return (
    <div className="glass2 toast flex items-center gap-3 rounded-float px-4 py-3.5" role={bad ? "alert" : "status"}>
      <span className={`status-ic size-[30px] ${bad ? "bg-r-bg text-bad" : "bg-t-bg text-ok"}`}>
        <Icon name={bad ? "alert" : "check"} size={16} />
      </span>
      <span className="flex flex-col gap-[3px]">
        <span className="text-ui font-semibold">{title}</span>
        {note ? <span className="text-meta text-muted">{note}</span> : null}
      </span>
    </div>
  );
}

export function Toaster() {
  const { toasts } = useAppState();
  return (
    <div className="toaster" aria-live="polite">
      {toasts.map((t) => <ToastItem key={t.id} {...t} />)}
    </div>
  );
}
