import { z } from "zod";
import { ALLOWED_DOC_MIMES, MAX_DOC_BYTES } from "./file-validation";

export const requestUploadUrlSchema = z.object({
  filename: z.string().trim().min(1, "Enter a file name.").max(200),
  mimeType: z.enum(ALLOWED_DOC_MIMES, {
    error: "Only PDF, JPG, PNG, or WebP files are allowed.",
  }),
  byteSize: z
    .number()
    .int()
    .min(1, "File cannot be empty.")
    .max(MAX_DOC_BYTES, "File exceeds the 5 MB maximum size limit."),
});

export const confirmUploadSchema = z.object({
  storageKey: z.string().trim().min(10, "Invalid storage key.").max(500),
  filename: z.string().trim().min(1).max(200),
  mimeType: z.enum(ALLOWED_DOC_MIMES, {
    error: "Only PDF, JPG, PNG, or WebP files are allowed.",
  }),
  expiresAt: z
    .string()
    .trim()
    .refine((val) => val === "" || !Number.isNaN(Date.parse(val)), {
      message: "Enter a valid expiry date.",
    })
    .optional()
    .nullable(),
});

export const adminReviewListQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  status: z
    .enum([
      "all",
      "manual_review",
      "processing",
      "registry_matched",
      "partially_verified",
      "verified",
      "rejected",
      "expired",
    ])
    .optional()
    .default("manual_review"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const reviewDecisionSchema = z
  .object({
    versionId: z.string().uuid("Invalid document version ID."),
    decision: z.enum(["approved", "rejected", "resubmission_requested", "escalated"]),
    notes: z.string().trim().max(500).optional().nullable(),
    expiresAt: z
      .string()
      .trim()
      .refine((val) => val === "" || !Number.isNaN(Date.parse(val)), {
        message: "Enter a valid expiry date.",
      })
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (
      (data.decision === "rejected" || data.decision === "resubmission_requested") &&
      (!data.notes || data.notes.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["notes"],
        message: "Provide a clear reason when rejecting or requesting resubmission.",
      });
    }
  });

export type RequestUploadUrlInput = z.infer<typeof requestUploadUrlSchema>;
export type ConfirmUploadInput = z.infer<typeof confirmUploadSchema>;
export type AdminReviewListQuery = z.infer<typeof adminReviewListQuerySchema>;
export type ReviewDecisionInput = z.infer<typeof reviewDecisionSchema>;
