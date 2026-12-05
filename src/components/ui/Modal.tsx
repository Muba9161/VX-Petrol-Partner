"use client";

import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import { useDialogA11y } from "@/hooks/useDialogA11y";
import { useSafeTimeout } from "@/hooks/useSafeTimeout";
import { IconButton } from "./Button";

const EXIT_MS = 280;
const noop = () => {};

export interface ModalApi {
  /** Plays the exit animation, then calls `onClose`. Use it for Cancel and after a successful submit. */
  close: () => void;
  /** id the dialog is labelled by. A custom `header` must put it on the visible title. */
  titleId: string;
}

/**
 * Overlay + dialog. Scrim and dialog animate separately; never animate the overlay's opacity.
 * `header` replaces the title in the top row (the close button stays). `dismissible={false}` blocks
 * Escape, the scrim and the close button, e.g. while a payment is processing.
 */
export function Modal({ title, header, onClose, children, wide, dismissible = true }: {
  title?: string;
  header?: ReactNode;
  onClose: () => void;
  children: ReactNode | ((api: ModalApi) => ReactNode);
  wide?: boolean;
  dismissible?: boolean;
}) {
  const titleId = useId();
  const [out, setOut] = useState(false);
  const closing = useRef(false);
  const schedule = useSafeTimeout();
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setOut(true);
    schedule(onClose, EXIT_MS);
  }, [onClose, schedule]);
  const ref = useDialogA11y(dismissible ? close : noop);

  return (
    <div className={`overlay${out ? " out" : ""}`}>
      <button type="button" className="scrim" aria-label="Close window" onClick={dismissible ? close : undefined} data-skip-focus />
      <div ref={ref} className={`dialog${wide ? " max-w-[520px]" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className={`flex items-center justify-between ${header ? "gap-2.5" : "gap-3"}`}>
          {header ?? <h2 id={titleId} className="title-dialog">{title}</h2>}
          <IconButton icon="close" label="Close" onClick={close} disabled={!dismissible} />
        </div>
        {typeof children === "function" ? children({ close, titleId }) : children}
      </div>
    </div>
  );
}
