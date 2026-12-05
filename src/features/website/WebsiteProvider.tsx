"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Splash } from "@/components/ui/Splash";
import { AuthDialog, type AuthMode } from "./AuthDialog";

interface WebsiteActions {
  openAuth: (mode: AuthMode) => void;
  replayIntro: () => void;
}

const WebsiteCtx = createContext<WebsiteActions | null>(null);

/** Client state for the otherwise server-rendered website: the auth dialog and the intro splash. */
export function WebsiteProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthMode | null>(null);
  const [replay, setReplay] = useState(0);
  const actions = useMemo<WebsiteActions>(() => ({ openAuth: setAuth, replayIntro: () => setReplay((r) => r + 1) }), []);
  return (
    <WebsiteCtx.Provider value={actions}>
      {children}
      {auth ? <AuthDialog initialMode={auth} onClose={() => setAuth(null)} /> : null}
      <Splash key={replay} replayKey={replay} allowSkip tagline="Onboarding and outlet management for India's fuel stations" />
    </WebsiteCtx.Provider>
  );
}

export function useWebsiteActions(): WebsiteActions {
  const actions = useContext(WebsiteCtx);
  if (!actions) throw new Error("useWebsiteActions must be used inside WebsiteProvider");
  return actions;
}
