"use client";

import { useApp } from "@/state/AppStore";
import { docCounts, eligibility } from "@/state/selectors";

/** The outlet picked in the switcher plus its derived verification and Saarthi state. */
export function useActiveOutlet() {
  const app = useApp();
  const { state } = app;
  const outlet = state.outlets.find((o) => o.id === state.activeOutlet) ?? state.outlets[0]!;
  const conditions = eligibility(state, outlet.id);
  return {
    ...app,
    outlet,
    counts: docCounts(state, outlet.id),
    conditions,
    live: conditions.every((c) => c.ok),
    visible: !!state.visible[outlet.id],
    team: state.team.filter((m) => m.outletId === outlet.id),
  };
}
