import { z } from "zod";

export const OMC_BRANDS = ["IOCL", "BPCL", "HPCL", "Nayara", "Jio-bp", "Shell", "Other"] as const;
export const FUEL_IDS = [
  "petrol",
  "diesel",
  "cng",
  "ev",
  "premium_petrol",
  "premium_diesel",
] as const;
export const PINCODE_RE = /^[1-9][0-9]{5}$/;

export const createOutletSchema = z.object({
  businessEntityId: z.string().uuid("Select a valid business entity."),
  name: z.string().trim().min(3, "Enter the outlet name.").max(180),
  label: z.string().trim().min(2, "Enter a short name for the outlet switcher.").max(60),
  omcBrand: z.string().trim().min(2, "Select an OMC brand.").max(60),
  address: z.string().trim().min(8, "Enter the full street address.").max(300),
  city: z.string().trim().min(2, "Enter the city.").max(80),
  state: z.string().trim().min(2, "Enter the state.").max(80),
  pincode: z.string().trim().regex(PINCODE_RE, "Enter a valid 6-digit Indian pincode."),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  hours: z.string().trim().min(2).max(120).default("Open · 24 hours"),
  fuels: z.array(z.enum(FUEL_IDS)).min(1, "Choose at least one fuel type."),
  facilities: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  isOpen: z.boolean().optional().default(true),
});

export const updateOutletSchema = z.object({
  businessEntityId: z.string().uuid("Select a valid business entity.").optional(),
  name: z.string().trim().min(3, "Enter the outlet name.").max(180).optional(),
  label: z.string().trim().min(2, "Enter a short name for the outlet switcher.").max(60).optional(),
  omcBrand: z.string().trim().min(2, "Select an OMC brand.").max(60).optional(),
  address: z.string().trim().min(8, "Enter the full street address.").max(300).optional(),
  city: z.string().trim().min(2, "Enter the city.").max(80).optional(),
  state: z.string().trim().min(2, "Enter the state.").max(80).optional(),
  pincode: z.string().trim().regex(PINCODE_RE, "Enter a valid 6-digit Indian pincode.").optional(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  hours: z.string().trim().min(2).max(120).optional(),
  fuels: z.array(z.enum(FUEL_IDS)).min(1, "Choose at least one fuel type.").optional(),
  facilities: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  isOpen: z.boolean().optional(),
  saarthiVisibilityEnabled: z.boolean().optional(),
});

export type CreateOutletInput = z.infer<typeof createOutletSchema>;
export type UpdateOutletInput = z.infer<typeof updateOutletSchema>;
