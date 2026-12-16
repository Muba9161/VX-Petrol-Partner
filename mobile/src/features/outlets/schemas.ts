import { z } from "zod";
import { FUEL_CODES } from "./fuels";

/** One outlet as the server returns it. Only the fields the app reads; extra ones are ignored. */
export const outletSchema = z.object({
  id: z.string(),
  businessEntityId: z.string(),
  name: z.string(),
  label: z.string(),
  omcBrand: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  pincode: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  hours: z.string(),
  fuels: z.array(z.enum(FUEL_CODES)),
  isOpen: z.boolean(),
});

/** Same list as the server (`src/server/entities/entity.validation.ts`). */
export const ENTITY_TYPES = ["proprietorship", "partnership", "llp", "pvt_ltd", "public_ltd"] as const;

/** A business entity (the legal owner of outlets). The PAN only ever comes back masked. */
export const entitySchema = z.object({
  id: z.string(),
  legalName: z.string(),
  entityType: z.enum(ENTITY_TYPES),
  panMasked: z.string(),
  gstin: z.string().nullable(),
});

export type Outlet = z.infer<typeof outletSchema>;
export type BusinessEntity = z.infer<typeof entitySchema>;
export type EntityType = BusinessEntity["entityType"];

/** The body of a create or full update, as the web app's outlet form sends it. */
export interface OutletInput {
  businessEntityId: string;
  name: string;
  label: string;
  omcBrand: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  hours: string;
  fuels: Outlet["fuels"];
  isOpen: boolean;
}

export interface EntityInput {
  legalName: string;
  entityType: EntityType;
  pan: string;
  gstin: string | null;
}
