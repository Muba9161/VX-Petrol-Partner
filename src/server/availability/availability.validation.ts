import { z } from "zod";
import {
  availabilitySourceEnum,
  availabilityStateEnum,
  fuelCodeEnum,
} from "@/db/schema/enums";

export const FUEL_CODE_VALUES = fuelCodeEnum.enumValues;
export const AVAILABILITY_STATE_VALUES = availabilityStateEnum.enumValues;
export const CLIENT_UPDATE_SOURCES = ["owner_portal", "attendant_app"] as const;
export type ClientAvailabilitySource = (typeof CLIENT_UPDATE_SOURCES)[number];
export type AvailabilitySourceValue = (typeof availabilitySourceEnum.enumValues)[number];

const singleFuelPatchSchema = z.object({
  fuelCode: z.enum(FUEL_CODE_VALUES),
  state: z.enum(AVAILABILITY_STATE_VALUES),
  note: z.string().trim().max(140, "Note must be 140 characters or fewer.").optional().nullable(),
});

export const availabilityUpdateSchema = z.union([
  z.object({
    mode: z.literal("confirm_all"),
    source: z.enum(CLIENT_UPDATE_SOURCES).optional(),
  }),
  z.object({
    mode: z.literal("set").optional(),
    fuelCode: z.enum(FUEL_CODE_VALUES),
    state: z.enum(AVAILABILITY_STATE_VALUES),
    note: z.string().trim().max(140, "Note must be 140 characters or fewer.").optional().nullable(),
    source: z.enum(CLIENT_UPDATE_SOURCES).optional(),
  }),
  z.object({
    mode: z.literal("batch").optional(),
    updates: z.array(singleFuelPatchSchema).min(1).max(10),
    source: z.enum(CLIENT_UPDATE_SOURCES).optional(),
  }),
]);

export const saarthiOutletsQuerySchema = z.object({
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  fuel: z.enum(FUEL_CODE_VALUES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type AvailabilityUpdateInput = z.infer<typeof availabilityUpdateSchema>;
export type SaarthiOutletsQuery = z.infer<typeof saarthiOutletsQuerySchema>;
