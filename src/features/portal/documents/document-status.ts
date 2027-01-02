import type { ApiDocumentDto } from "@/lib/api/portal.api";
import type { DocStatus } from "@/types/domain";

const DAY_MS = 86_400_000;

export const needsUpload = (status: DocStatus) =>
  status === "missing" || status === "resubmit" || status === "rejected" || status === "expired";

export const daysUntil = (iso: string | null): number | null =>
  iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / DAY_MS) : null;

/** The file on record, and what the reviewer said about it. */
export const describeFile = ({ activeVersion, rejectionReason }: ApiDocumentDto): string =>
  [
    activeVersion ? `v${activeVersion.versionNumber} · ${activeVersion.originalFilename}` : "Not uploaded yet",
    rejectionReason,
  ]
    .filter(Boolean)
    .join(". ");

/** How far an outlet is through the documents it must have. */
export function mandatoryProgress(documents: ApiDocumentDto[]) {
  const mandatory = documents.filter((d) => d.requirementLevel === "mandatory");
  return { verified: mandatory.filter((d) => d.status === "verified").length, total: mandatory.length };
}
