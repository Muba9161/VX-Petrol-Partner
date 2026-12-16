import type { FuelCode } from "./fuels";
import type { EntityInput, EntityType, Outlet, OutletInput } from "./schemas";

/** Same choices and rules as the web outlet form and the server (`outlet.validation.ts`). */
export const OMC_BRANDS = ["IOCL", "BPCL", "HPCL", "Nayara", "Jio-bp", "Shell", "Other"] as const;

export const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  proprietorship: "Sole proprietorship",
  partnership: "Partnership firm",
  llp: "Limited liability partnership (LLP)",
  pvt_ltd: "Private limited (Pvt. Ltd.)",
  public_ltd: "Public limited",
};

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PINCODE_RE = /^[1-9][0-9]{5}$/;
export const DEFAULT_HOURS = "Open · 24 hours";

/** Everything the form holds, as typed. Numbers stay text until the form is checked. */
export interface OutletFormValues {
  /** An existing entity's id, or null to add a new entity with the fields below. */
  entityId: string | null;
  legalName: string;
  entityType: EntityType;
  pan: string;
  gstin: string;
  name: string;
  label: string;
  omcBrand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  hours: string;
  latitude: string;
  longitude: string;
  fuels: FuelCode[];
  isOpen: boolean;
}

export type FormErrors = Partial<Record<keyof OutletFormValues | "form", string>>;

/** Starting values: the outlet being edited, or a new outlet on the first entity. */
export function initialValues(outlet: Outlet | null, firstEntityId: string | null): OutletFormValues {
  return {
    entityId: outlet?.businessEntityId ?? firstEntityId,
    legalName: "",
    entityType: "proprietorship",
    pan: "",
    gstin: "",
    name: outlet?.name ?? "",
    label: outlet?.label ?? "",
    omcBrand: outlet?.omcBrand ?? "IOCL",
    address: outlet?.address ?? "",
    city: outlet?.city ?? "",
    state: outlet?.state ?? "",
    pincode: outlet?.pincode ?? "",
    hours: outlet?.hours ?? "",
    latitude: outlet?.latitude != null ? String(outlet.latitude) : "",
    longitude: outlet?.longitude != null ? String(outlet.longitude) : "",
    fuels: outlet ? [...outlet.fuels] : ["petrol", "diesel"],
    isOpen: outlet?.isOpen ?? true,
  };
}

function coordinate(text: string, limit: number, message: string): { value: number | null } | { error: string } {
  const trimmed = text.trim();
  if (trimmed === "") return { value: null };
  const value = Number(trimmed);
  return Number.isNaN(value) || value < -limit || value > limit ? { error: message } : { value };
}

export type CheckedForm =
  | { errors: FormErrors }
  | { newEntity: EntityInput | null; outlet: Omit<OutletInput, "businessEntityId"> };

/**
 * Checks the form the same way as the web app, and returns either the field errors or the
 * request bodies. `otherLabels` are the short names of the person's other outlets.
 */
export function checkOutletForm(values: OutletFormValues, otherLabels: readonly string[]): CheckedForm {
  const v = (text: string) => text.trim();
  const errors: FormErrors = {};

  const newEntity = values.entityId === null;
  if (newEntity) {
    if (v(values.legalName).length < 2) errors.legalName = "Enter the legal business name.";
    if (!PAN_RE.test(v(values.pan).toUpperCase())) errors.pan = "Enter a valid 10-character PAN (e.g. AABCA1234F).";
    const gstin = v(values.gstin).toUpperCase();
    if (gstin !== "" && !GSTIN_RE.test(gstin)) errors.gstin = "Enter a valid 15-character GSTIN.";
  }

  if (v(values.name).length < 3) errors.name = "Enter the outlet name.";
  if (v(values.label).length < 2) errors.label = "Enter a short name for the outlet switcher.";
  else if (otherLabels.some((label) => label.toLowerCase() === v(values.label).toLowerCase())) {
    errors.label = "Another outlet already uses this short name.";
  }
  if (v(values.omcBrand).length < 2) errors.omcBrand = "Select an OMC brand.";
  if (v(values.address).length < 8) errors.address = "Enter the full street address.";
  if (v(values.city).length < 2) errors.city = "Enter the city.";
  if (v(values.state).length < 2) errors.state = "Enter the state.";
  if (!PINCODE_RE.test(v(values.pincode))) errors.pincode = "Enter a valid 6-digit Indian pincode.";
  if (values.fuels.length === 0) errors.fuels = "Choose at least one fuel type.";

  const latitude = coordinate(values.latitude, 90, "Enter a valid latitude (-90 to 90).");
  const longitude = coordinate(values.longitude, 180, "Enter a valid longitude (-180 to 180).");
  if ("error" in latitude) errors.latitude = latitude.error;
  if ("error" in longitude) errors.longitude = longitude.error;

  if (Object.keys(errors).length > 0 || "error" in latitude || "error" in longitude) return { errors };

  return {
    newEntity: newEntity
      ? {
          legalName: v(values.legalName),
          entityType: values.entityType,
          pan: v(values.pan).toUpperCase(),
          gstin: v(values.gstin) ? v(values.gstin).toUpperCase() : null,
        }
      : null,
    outlet: {
      name: v(values.name),
      label: v(values.label),
      omcBrand: v(values.omcBrand),
      address: v(values.address),
      city: v(values.city),
      state: v(values.state),
      pincode: v(values.pincode),
      latitude: latitude.value,
      longitude: longitude.value,
      hours: v(values.hours) || DEFAULT_HOURS,
      fuels: values.fuels,
      isOpen: values.isOpen,
    },
  };
}

/** The web page's search: name, city, state, OMC and address. */
export function filterOutlets(outlets: readonly Outlet[], query: string): Outlet[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...outlets];
  return outlets.filter((o) =>
    `${o.name} ${o.city} ${o.state} ${o.omcBrand} ${o.address}`.toLowerCase().includes(q),
  );
}

/** "24 hours" rather than "Open · 24 hours", as the web card's tag shows it. */
export function hoursTag(hours: string): string {
  return hours.replace("Open · ", "");
}
