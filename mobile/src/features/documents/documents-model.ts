import type { ChipTone } from "@/components/ui/Chip";
import type { DocumentReview, DocumentStatus, OutletDocument } from "./schemas";

/** Same limits as the server (`src/server/documents/file-validation.ts`). */
export const ALLOWED_MIMES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type AllowedMime = (typeof ALLOWED_MIMES)[number];
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/**
 * Records that carry an expiry date, so the upload sheet asks for one. Same list as the web
 * app's upload dialog (`src/features/portal/shared/UploadDialog.tsx`).
 */
const RENEWABLE_CODES = new Set([
  "OMC_DEALERSHIP_LOI",
  "PESO_EXPLOSIVE_LICENCE",
  "LEGAL_METROLOGY_CERT",
  "FIRE_SAFETY_NOC",
  "STATE_PCB_CONSENT",
]);

export function asksForExpiry(docCode: string): boolean {
  return RENEWABLE_CODES.has(docCode);
}

/** Chip text and tone for each status, as the web app's status chips show them. */
export const DOCUMENT_CHIP: Record<DocumentStatus, { label: string; tone: ChipTone }> = {
  verified: { label: "Verified", tone: "success" },
  registry_matched: { label: "Registry matched", tone: "success" },
  partially_verified: { label: "Partially verified", tone: "attention" },
  manual_review: { label: "Manual review", tone: "attention" },
  uploaded: { label: "Processing", tone: "neutral" },
  processing: { label: "Processing", tone: "neutral" },
  rejected: { label: "Rejected", tone: "error" },
  expired: { label: "Expired", tone: "error" },
  missing: { label: "Not uploaded", tone: "neutral" },
};

export const REQUIREMENT_LABEL: Record<OutletDocument["requirementLevel"], string> = {
  mandatory: "Mandatory",
  conditional: "Conditional",
  optional: "Optional",
};

export const DECISION_LABEL: Record<DocumentReview["decision"], string> = {
  approved: "Approved",
  rejected: "Rejected",
  resubmission_requested: "Resubmission requested",
  escalated: "Escalated",
};

/** A document the owner should fix by uploading a new copy. */
export function needsUpload(status: DocumentStatus): boolean {
  return status === "missing" || status === "rejected" || status === "expired";
}

/** The upload button's wording, as on the web: first upload, renewal or another try. */
export function uploadLabel(status: DocumentStatus): string {
  if (status === "missing") return "Upload";
  return status === "verified" ? "Renew" : "Upload again";
}

export type DocumentFilter = "all" | "attention" | "verified";

export interface ChecklistSummary {
  mandatoryVerified: number;
  mandatoryTotal: number;
  counts: Record<DocumentFilter, number>;
}

/** Progress and filter counts, worked out the same way as the web Documents page. */
export function summarizeChecklist(docs: readonly OutletDocument[]): ChecklistSummary {
  const mandatory = docs.filter((d) => d.requirementLevel === "mandatory");
  return {
    mandatoryVerified: mandatory.filter((d) => d.status === "verified").length,
    mandatoryTotal: mandatory.length,
    counts: {
      all: docs.length,
      attention: docs.filter((d) => d.status !== "verified" && d.requirementLevel !== "optional").length,
      verified: docs.filter((d) => d.status === "verified").length,
    },
  };
}

export function filterDocuments(docs: readonly OutletDocument[], filter: DocumentFilter): OutletDocument[] {
  if (filter === "verified") return docs.filter((d) => d.status === "verified");
  if (filter === "attention") return docs.filter((d) => d.status !== "verified");
  return [...docs];
}

/** "Expires in 12 days", "Expires today" or "Expired", from an ISO date. */
export function expiryText(expiresAt: string, now: Date): string {
  const days = Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / 86_400_000);
  if (days < 0) return "Expired";
  if (days === 0) return "Expires today";
  return days === 1 ? "Expires in 1 day" : `Expires in ${days} days`;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A file's problem in plain words, or null when the server will accept it. */
export function fileProblem(file: { mimeType: string; size: number | null }): string | null {
  if (!(ALLOWED_MIMES as readonly string[]).includes(file.mimeType)) {
    return "Use a PDF, JPG, PNG or WebP file.";
  }
  if (file.size !== null && file.size > MAX_FILE_BYTES) {
    return "The file is larger than 5 MB. Upload a smaller copy.";
  }
  if (file.size === 0) return "This file is empty. Choose another one.";
  return null;
}

/**
 * Reads an expiry date typed as DD/MM/YYYY (the usual way in India). Returns YYYY-MM-DD, or an
 * error message. An empty field means "no expiry".
 */
export function parseExpiry(text: string): { iso: string | null } | { error: string } {
  const value = text.trim();
  if (value === "") return { iso: null };
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value);
  if (!match) return { error: "Enter the date as DD/MM/YYYY, for example 31/03/2027." };
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return { error: "That date does not exist. Check the day and month." };
  }
  return { iso: date.toISOString().slice(0, 10) };
}

/** DD/MM/YYYY for an ISO date, to prefill the expiry field. */
export function expiryInput(expiresAt: string | null): string {
  if (!expiresAt) return "";
  const [year, month, day] = expiresAt.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}
