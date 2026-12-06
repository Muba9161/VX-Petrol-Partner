import { describe, expect, it } from "vitest";
import type { EntityType } from "@/db/schema/enums";
import {
  ALWAYS_REVIEWER_DOC_CODES,
  buildComplianceChecklist,
} from "@/server/documents/checklist.rules";

const REGULATORY_AND_OMC_CODES = [
  "OMC_DEALERSHIP_LOI",
  "PESO_EXPLOSIVE_LICENCE",
  "LEGAL_METROLOGY_CERT",
  "FIRE_SAFETY_NOC",
  "STATE_PCB_CONSENT",
] as const;

describe("Dynamic compliance checklist rules", () => {
  const cases: { entityType: EntityType; expectedSpecific: string[] }[] = [
    { entityType: "proprietorship", expectedSpecific: ["SHOP_ESTABLISHMENT_UDYAM"] },
    { entityType: "partnership", expectedSpecific: ["PARTNERSHIP_DEED"] },
    { entityType: "llp", expectedSpecific: ["LLP_COI", "LLP_AGREEMENT"] },
    { entityType: "pvt_ltd", expectedSpecific: ["CIN_COI", "MOA_AOA", "BOARD_RESOLUTION"] },
    { entityType: "public_ltd", expectedSpecific: ["CIN_COI", "MOA_AOA", "BOARD_RESOLUTION"] },
  ];

  it.each(cases)(
    "generates exact entity-specific and core docs for $entityType",
    ({ entityType, expectedSpecific }) => {
      const items = buildComplianceChecklist({
        entityType,
        omcBrand: "IOCL",
        hasGstin: true,
      });
      const codes = items.map((i) => i.docCode);

      for (const code of expectedSpecific) {
        expect(codes).toContain(code);
      }
      for (const regCode of REGULATORY_AND_OMC_CODES) {
        const item = items.find((i) => i.docCode === regCode);
        expect(item).toBeDefined();
        expect(item?.needsReviewer).toBe(true);
        expect(item?.requirementLevel).toBe("mandatory");
        expect(ALWAYS_REVIEWER_DOC_CODES.has(regCode)).toBe(true);
      }

      const gst = items.find((i) => i.docCode === "GSTIN_CERT");
      expect(gst?.requirementLevel).toBe("mandatory");

      const bank = items.find((i) => i.docCode === "BANK_ACCOUNT_PROOF");
      expect(bank?.requirementLevel).toBe("optional");
    },
  );

  it("marks GSTIN_CERT conditional when entity has no GSTIN", () => {
    const items = buildComplianceChecklist({
      entityType: "proprietorship",
      omcBrand: "BPCL",
      hasGstin: false,
    });
    const gst = items.find((i) => i.docCode === "GSTIN_CERT");
    expect(gst?.requirementLevel).toBe("conditional");
  });
});
