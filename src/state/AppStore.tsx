"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import { reducer } from "./reducer";
import { initialState } from "./seed";
import type { Action, AppState } from "./types";

interface Ctx { state: AppState; dispatch: Dispatch<Action>; toast: (title: string, note?: string, tone?: "ok" | "bad") => void }
const AppCtx = createContext<Ctx | null>(null);

/** Single front-end store shared by the portal and the attendant app (mock data, no backend). */
export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);

  // Freshness clock: one tick per minute.
  useEffect(() => {
    const id = setInterval(() => dispatch({ type: "tick" }), 60_000);
    return () => clearInterval(id);
  }, []);

  // Document verification stages advance while anything is processing.
  const processing = state.docs.some((d) => d.status === "processing");
  useEffect(() => {
    if (!processing) return;
    const id = setInterval(() => dispatch({ type: "tickDocs" }), 1200);
    return () => clearInterval(id);
  }, [processing]);

  const value = useMemo<Ctx>(
    () => ({ state, dispatch, toast: (title, note, tone) => dispatch({ type: "toast", title, note, tone }) }),
    [state],
  );
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used inside AppStoreProvider");
  return ctx;
}
