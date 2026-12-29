"use client";

import { useApp } from "@/state/AppStore";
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

/** The outlet picked in the switcher, beside the shared store. */
export function useActiveOutlet() {
  const app = useApp();
  const { outlets, activeOutlet } = app.state;
  const found = outlets.find((o) => o.id === activeOutlet) ?? outlets[0] ?? null;
  return { ...app, hasOutlet: found !== null, outlet: found ?? EMPTY_OUTLET };
}
