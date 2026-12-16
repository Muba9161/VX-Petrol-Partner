import type { AvailabilityLog } from "@/features/attendant/schemas";

export function makeAvailabilityLog(fields: Partial<AvailabilityLog> & Pick<AvailabilityLog, "id">): AvailabilityLog {
  return {
    fuelCode: "petrol",
    newState: "available",
    updateSource: "attendant_app",
    note: null,
    updatedByName: "Vikram J.",
    createdAt: new Date().toISOString(),
    ...fields,
  };
}
