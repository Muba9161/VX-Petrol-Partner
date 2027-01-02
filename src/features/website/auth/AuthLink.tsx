"use client";

import type { MouseEvent, ReactNode } from "react";
import type { AuthMode } from "../AuthDialog";
import { useOpenAuthDialog } from "./AuthDialogHost";

/** Opens the dialog in place. It is a real address too, so it can be opened in a new tab or shared. */
export function AuthLink({ mode, className, children }: { mode: AuthMode; className?: string; children: ReactNode }) {
  const open = useOpenAuthDialog();
  const onClick = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    open(mode);
  };
  return (
    <a className={className} href={`/?auth=${mode}`} onClick={onClick}>
      {children}
    </a>
  );
}
