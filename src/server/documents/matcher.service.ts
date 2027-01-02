import type { MismatchFlag, OcrExtractedData } from "@/server/integrations/verification.types";
import { maskPan } from "@/server/lib/crypto";

function normalizeLegalName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\bprivate\s+limited\b/g, "pvt ltd")
    .replace(/\bpvt\.?\s*ltd\.?\b/g, "pvt ltd")
    .replace(/\blimited\s+liability\s+partnership\b/g, "llp")
    .replace(/\bpublic\s+limited\b/g, "ltd")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function maskGstin(gstin: string): string {
  const clean = gstin.trim().toUpperCase();
  if (clean.length !== 15) return "***************";
  return `${clean.slice(0, 2)}*****${clean.slice(11)}`;
}

export function evaluateCrossDocumentMismatches(params: {
  extracted: OcrExtractedData | null | undefined;
  entity: {
    legalName: string;
    panPlain: string;
    gstin: string | null;
  };
  outlet: {
    address: string;
    pincode: string;
  };
}): MismatchFlag[] {
  const { extracted, entity, outlet } = params;
  if (!extracted) return [];

  const flags: MismatchFlag[] = [];

  if (extracted.pan) {
    const extPan = extracted.pan.trim().toUpperCase();
    const expPan = entity.panPlain.trim().toUpperCase();
    if (extPan !== expPan) {
      flags.push({
        field: "pan",
        severity: "critical",
        expectedMasked: maskPan(expPan),
        extractedMasked: maskPan(extPan),
        message: "Extracted PAN does not match the registered business entity PAN.",
      });
    }
  }

  if (extracted.gstin && entity.gstin) {
    const extGstin = extracted.gstin.trim().toUpperCase();
    const expGstin = entity.gstin.trim().toUpperCase();
    if (extGstin !== expGstin) {
      flags.push({
        field: "gstin",
        severity: "critical",
        expectedMasked: maskGstin(expGstin),
        extractedMasked: maskGstin(extGstin),
        message: "Extracted GSTIN does not match the registered entity GSTIN.",
      });
    }
  }

  if (extracted.legalName) {
    const normExp = normalizeLegalName(entity.legalName);
    const normExt = normalizeLegalName(extracted.legalName);
    if (normExp && normExt && !normExp.includes(normExt) && !normExt.includes(normExp)) {
      flags.push({
        field: "legalName",
        severity: "warning",
        expectedMasked: entity.legalName,
        extractedMasked: extracted.legalName.trim(),
        message: "Extracted legal name differs materially from the business entity name.",
      });
    }
  }

  if (extracted.pincode) {
    const extPin = extracted.pincode.trim();
    const expPin = outlet.pincode.trim();
    if (extPin !== expPin) {
      flags.push({
        field: "pincode",
        severity: "warning",
        expectedMasked: expPin,
        extractedMasked: extPin,
        message: "Extracted pincode does not match the outlet pincode.",
      });
    }
  }

  return flags;
}
