import type { OutletDocument } from "@/features/documents/schemas";

/** A checklist row with safe defaults; tests override only the fields they care about. */
export function makeDocument(overrides: Partial<OutletDocument> & Pick<OutletDocument, "id">): OutletDocument {
  return {
    docCode: `CODE_${overrides.id.toUpperCase()}`,
    title: `Doc ${overrides.id}`,
    requirementLevel: "mandatory",
    status: "missing",
    needsReviewer: false,
    expiresAt: null,
    rejectionReason: null,
    versionCount: 0,
    activeVersion: null,
    ...overrides,
  };
}
