"use client";

import { Tabs } from "@/components/ui/Tabs";
import { useApp } from "@/state/AppStore";

/** Picks the outlet the portal screens show. */
export function OutletSwitcher() {
  const { state, dispatch } = useApp();
  return (
    <Tabs
      glass
      label="Choose outlet"
      tabs={state.outlets.map((o) => ({ id: o.id, label: o.label }))}
      value={state.activeOutlet}
      onChange={(id) => dispatch({ type: "setOutlet", id })}
    />
  );
}
