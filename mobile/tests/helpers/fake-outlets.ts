import type { Outlet } from "@/features/outlets/schemas";

/** An outlet with safe defaults; tests override only the fields they care about. */
export function makeOutlet(overrides: Partial<Outlet> & Pick<Outlet, "id">): Outlet {
  return {
    businessEntityId: "entity-1",
    name: "City Outlet · Pune",
    label: "City Outlet",
    omcBrand: "IOCL",
    address: "Plot 12, Station Road",
    city: "Pune",
    state: "Maharashtra",
    pincode: "411001",
    latitude: null,
    longitude: null,
    hours: "Open · 24 hours",
    fuels: ["petrol", "diesel"],
    isOpen: true,
    ...overrides,
  };
}
