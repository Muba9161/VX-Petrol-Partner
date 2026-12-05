"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { IconButton } from "./Button";

/** Overlay + dialog. Scrim and dialog animate separately; never animate the overlay's opacity. */
export function Modal({ title, titleId = "dlg-title", onClose, children, max = 460, header }: {
  title?: string; titleId?: string; onClose: () => void; children: ReactNode; max?: number; header?: ReactNode;
}) {
  const [out, setOut] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const close = useCallback(() => {
    setOut(true);
    timer.current = setTimeout(onClose, 280);
  }, [onClose]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const ref = useDialogA11y(close);

  return (
    <div className={`overlay${out ? " out" : ""}`}>
      <button type="button" className="scrim" aria-label="Close window" onClick={close} data-skip-focus />
      <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} style={{ maxWidth: max }}>
        {header ?? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <h2 id={titleId} style={{ margin: 0, fontSize: 22, letterSpacing: "-.02em", fontWeight: 600 }}>{title}</h2>
            <IconButton icon="close" label="Close" onClick={close} />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
