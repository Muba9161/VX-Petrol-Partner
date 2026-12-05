"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useApp } from "@/state/AppStore";

/** Bell with an unread marker and a popover list. Focus moves into the popover and returns to the bell. */
export function NotificationBell() {
  const { state, dispatch } = useApp();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const unread = state.notices.filter((n) => !n.read).length;

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("button:not([disabled])")?.focus();
    const close = (returnFocus: boolean) => {
      setOpen(false);
      if (returnFocus) bell.current?.focus();
    };
    const onDoc = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) close(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(true); };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button ref={bell} type="button" className="iconbtn" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="bell" size={18} />
        {unread > 0 ? <span className="absolute top-2.5 right-[11px] size-2 rounded-full border-2 border-[var(--ring)] bg-accent" /> : null}
      </button>
      {open ? (
        <div ref={panel} className="popover" role="dialog" aria-label="Notifications">
          <div className="flex flex-wrap items-center justify-between">
            <span className="kicker">Notifications</span>
            <button type="button" className="textbtn min-h-8" onClick={() => dispatch({ type: "readAllNotices" })} disabled={unread === 0}>Mark all read</button>
          </div>
          <ul className="list">
            {state.notices.map((n) => (
              <li key={n.id}>
                <button type="button" className="row w-full cursor-pointer flex-nowrap items-start text-left text-inherit" onClick={() => dispatch({ type: "readNotice", id: n.id })}>
                  <span className={`dot mt-1.5 ${n.read ? "bg-unk" : "bg-accent"}`} aria-hidden="true" />
                  <span className="flex flex-col gap-[3px]">
                    <span className={`text-ui ${n.read ? "font-medium" : "font-semibold"}`}>{n.title}{n.read ? "" : " (unread)"}</span>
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
