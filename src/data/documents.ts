import type { OutletDocument } from "@/types/domain";

type Seed = Pick<OutletDocument, "name" | "needsReviewer"> & { expiresInDays: number | null };
// SAMPLE checklist (9 items). The exact checklist per entity type is an open requirement.
const CHECKLIST: Seed[] = [
  { name: "PAN card", needsReviewer: false, expiresInDays: null },
  { name: "GST certificate", needsReviewer: false, expiresInDays: null },
  { name: "CIN certificate", needsReviewer: false, expiresInDays: null },
  { name: "Dealership agreement", needsReviewer: true, expiresInDays: 210 },
  { name: "PESO licence", needsReviewer: true, expiresInDays: 21 },
  { name: "Legal Metrology verification", needsReviewer: true, expiresInDays: 48 },
  { name: "Trade licence", needsReviewer: false, expiresInDays: 290 },
  { name: "Outlet address proof", needsReviewer: false, expiresInDays: null },
  { name: "Bank account proof", needsReviewer: false, expiresInDays: null },
];

const META: Record<string, string> = {
  "PAN card": "Registry matched · reviewer approved",
  "GST certificate": "GSTIN and legal name match PAN",
  "CIN certificate": "Company registry matched",
  "Dealership agreement": "Reviewer approved",
  "PESO licence": "Reviewer approved",
  "Legal Metrology verification": "Dispensers 1–4 · reviewer approved",
  "Trade licence": "Reviewer approved",
  "Outlet address proof": "Address matches outlet record",
  "Bank account proof": "Account holder matches PAN",
};

export function seedDocuments(): OutletDocument[] {
  const docs: OutletDocument[] = [];
  for (const outletId of ["highway", "city"]) {
    CHECKLIST.forEach((c, i) => {
      let status: OutletDocument["status"] = "verified";
      let meta = META[c.name]!;
      let note: string | undefined;
      let expiresInDays = c.expiresInDays;
      if (outletId === "city") {
        if (c.name === "PESO licence") {
          status = "manual";
          meta = "No registry check available";
          note = "A reviewer is verifying it";
          expiresInDays = null;
        }
        if (c.name === "Trade licence") {
          status = "resubmit";
          meta = "Photo is unreadable";
          note = "Upload a clearer copy";
        }
        if (c.name === "Legal Metrology verification") expiresInDays = 34;
        if (c.name === "Dealership agreement") expiresInDays = 160;
      }
      docs.push({
        id: `${outletId}-d${i + 1}`,
        outletId,
        name: c.name,
        meta,
        status,
        stage: 4,
        needsReviewer: c.needsReviewer,
        expiresInDays,
        note,
      });
    });
  }
  return docs;
}

/** A new outlet starts with every checklist item not yet uploaded. */
export function blankDocuments(outletId: string): OutletDocument[] {
  return CHECKLIST.map((c, i) => ({
    id: `${outletId}-d${i + 1}`,
    outletId,
    name: c.name,
    meta: "Not uploaded yet",
    status: "missing" as const,
    stage: 0,
    needsReviewer: c.needsReviewer,
    expiresInDays: null,
  }));
}
