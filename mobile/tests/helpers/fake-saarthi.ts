import type { SaarthiStatus } from "@/features/saarthi/schemas";

/** A Saarthi status for City Outlet; not eligible and switched off unless the test says otherwise. */
export function makeSaarthiStatus(fields: Partial<SaarthiStatus> = {}): SaarthiStatus {
  return {
    outletId: "outlet-1",
    eligible: false,
    visible: false,
    conditions: [],
    publicPreview: {
      public_name: "City Outlet · Pune",
      address: "Shivaji Nagar, Pune",
      operating_hours: "6:00 am – 10:00 pm",
      operational_status: "open",
      fuel_types: ["petrol", "diesel"],
      availability_by_fuel: {
        petrol: { state: "available", age_minutes: 4 },
        diesel: { state: "unknown", age_minutes: null },
      },
    },
    syncLogs: [],
    ...fields,
  };
}
