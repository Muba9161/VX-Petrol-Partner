"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, type Dispatch, type ReactNode } from "react";
import { reducer } from "./reducer";
import { initialState } from "./seed";
import type { Action, AppState } from "./types";

export type ToastTone = "ok" | "bad";
interface AppActions { dispatch: Dispatch<Action>; toast: (title: string, note?: string, tone?: ToastTone) => void }

// Separate contexts: components that only dispatch do not re-render on every clock tick.
const StateCtx = createContext<AppState | null>(null);
const ActionsCtx = createContext<AppActions | null>(null);

/** Single front-end store shared by the website, portal and attendant app (mock data, no backend). */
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

  const actions = useMemo<AppActions>(
    () => ({ dispatch, toast: (title, note, tone) => dispatch({ type: "toast", title, note, tone }) }),
    [],
  );
  return (
    <ActionsCtx.Provider value={actions}>
      <StateCtx.Provider value={state}>{children}</StateCtx.Provider>
    </ActionsCtx.Provider>
  );
}

export function useAppState(): AppState {
  const state = useContext(StateCtx);
  if (!state) throw new Error("useAppState must be used inside AppStoreProvider");
  return state;
}

export function useAppActions(): AppActions {
  const actions = useContext(ActionsCtx);
  if (!actions) throw new Error("useAppActions must be used inside AppStoreProvider");
  return actions;
}

/** State plus actions, for components that need both. */
export function useApp(): AppActions & { state: AppState } {
  return { state: useAppState(), ...useAppActions() };
}
