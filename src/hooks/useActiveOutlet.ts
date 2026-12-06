"use client";

import { useApp } from "@/state/AppStore";
import { docCounts, eligibility, isLive } from "@/state/selectors";
import type { Outlet } from "@/types/domain";

const EMPTY_OUTLET: Outlet = {
  id: "",
  label: "No outlet",
  name: "No outlet added yet",
  address: "",
  city: "",
  hours: "",
  open: false,
  fuels: [],
  summaryLive: "Add your first outlet to begin verification.",
};

/** The outlet picked in the switcher plus its derived verification and Saarthi state. */
export function useActiveOutlet() {
  const app = useApp();
  const { state } = app;
  const found = state.outlets.find((o) => o.id === state.activeOutlet) ?? state.outlets[0] ?? null;
  const outlet = found ?? EMPTY_OUTLET;
  return {
    ...app,
    hasOutlet: found !== null,
    outlet,
    counts: found ? docCounts(state, found.id) : { verified: 0, total: 0, docs: [] },
    conditions: found ? eligibility(state, found.id) : [],
    live: found ? isLive(state, found.id) : false,
    visible: found ? !!state.visible[found.id] : false,
    team: found ? state.team.filter((m) => m.outletId === found.id) : [],
  };
}
