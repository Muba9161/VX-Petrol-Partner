import type { FieldErrors } from "@/lib/validation";
import type { FuelId, Outlet } from "@/types/domain";

export type OutletField = "name" | "label" | "address" | "city" | "fuels";
export type OutletErrors = FieldErrors<OutletField>;

/** Rules for the add / edit outlet form. Short names must be unique across the owner's outlets. */
export function validateOutlet(
  value: (name: string) => string,
  fuels: FuelId[],
  outlets: Outlet[],
  editingId?: string,
): OutletErrors {
  const errors: OutletErrors = {};
  const label = value("label");
  if (value("name").length < 3) errors.name = "Enter the outlet name.";
  if (label.length < 2) errors.label = "Enter a short name for the outlet switcher.";
  else if (outlets.some((o) => o.id !== editingId && o.label.toLowerCase() === label.toLowerCase())) errors.label = "Another outlet already uses this short name.";
  if (value("address").length < 8) errors.address = "Enter the full street address.";
  if (value("city").length < 2) errors.city = "Enter the city.";
  if (fuels.length === 0) errors.fuels = "Choose at least one fuel type.";
  return errors;
}
