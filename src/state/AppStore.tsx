"use client";

import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import { reducer } from "./reducer";
import { initialState } from "./initial-state";
import type { Action, AppState } from "./types";

interface Ctx { state: AppState; dispatch: Dispatch<Action>; toast: (title: string, note?: string, tone?: "ok" | "bad") => void }
const AppCtx = createContext<Ctx | null>(null);

/** What the portal, the attendant app and the admin pages share in the browser. */
export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);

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
