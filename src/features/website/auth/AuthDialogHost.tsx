"use client";

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { AuthMode } from "../AuthDialog";

/** Fetched when somebody asks for it: most visitors only read the page. */
const AuthDialog = dynamic(() => import("../AuthDialog").then((module) => module.AuthDialog), { ssr: false });

const OpenAuthDialog = createContext<((mode: AuthMode) => void) | null>(null);

export function useOpenAuthDialog(): (mode: AuthMode) => void {
  const open = useContext(OpenAuthDialog);
  if (!open) throw new Error("useOpenAuthDialog must be used inside AuthDialogHost");
  return open;
}

const isAuthMode = (value: string | null): value is AuthMode => value === "signin" || value === "signup";

/**
 * Holds the sign in and sign up dialog for the website around it. A link of the
 * form `/?auth=signin&next=/portal` opens it on arrival, which is where the
 * portal sends somebody who is not signed in.
 */
export function AuthDialogHost({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{ mode: AuthMode; nextPath: string | null } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("auth");
    if (!isAuthMode(mode)) return;
    const timer = setTimeout(() => setRequest({ mode, nextPath: params.get("next") }), 0);
    return () => clearTimeout(timer);
  }, []);

  const open = useCallback((mode: AuthMode) => setRequest({ mode, nextPath: null }), []);

  return (
    <OpenAuthDialog.Provider value={open}>
      {children}
      {request ? (
        // The website is always dark, so its dialog is too.
        <div data-theme="dark">
          <AuthDialog initialMode={request.mode} nextPath={request.nextPath} onClose={() => setRequest(null)} />
        </div>
      ) : null}
    </OpenAuthDialog.Provider>
  );
}
