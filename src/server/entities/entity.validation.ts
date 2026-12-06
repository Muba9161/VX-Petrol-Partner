import { z } from "zod";

export const ENTITY_TYPES = [
  "proprietorship",
  "partnership",
  "llp",
  "pvt_ltd",
  "public_ltd",
] as const;

export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const createEntitySchema = z.object({
  legalName: z.string().trim().min(2, "Enter the legal business name.").max(180),
  entityType: z.enum(ENTITY_TYPES),
  pan: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => PAN_RE.test(v), {
      message: "Enter a valid 10-character PAN (e.g. AABCA1234F).",
    }),
  gstin: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => v === "" || GSTIN_RE.test(v), {
      message: "Enter a valid 15-character GSTIN.",
    })
    .optional()
    .nullable(),
});

export const updateEntitySchema = z.object({
  legalName: z.string().trim().min(2, "Enter the legal business name.").max(180).optional(),
  entityType: z.enum(ENTITY_TYPES).optional(),
  gstin: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => v === "" || GSTIN_RE.test(v), {
      message: "Enter a valid 15-character GSTIN.",
    })
    .optional()
    .nullable(),
});

export type CreateEntityInput = z.infer<typeof createEntitySchema>;
export type UpdateEntityInput = z.infer<typeof updateEntitySchema>;
