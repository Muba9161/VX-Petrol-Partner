export interface OcrExtractedData {
  pan?: string | null;
  gstin?: string | null;
  cin?: string | null;
  legalName?: string | null;
  address?: string | null;
  pincode?: string | null;
  licenceNumber?: string | null;
  expiryDate?: string | null;
}

export interface MismatchFlag {
  field: "pan" | "gstin" | "legalName" | "address" | "pincode";
  severity: "warning" | "critical";
  expectedMasked: string;
  extractedMasked: string;
  message: string;
}

export interface RegistryVerificationResult {
  provider: "cashfree" | "way2api" | "digilocker" | "mock";
  mode: "live" | "sandbox" | "mock";
  matched: boolean;
  details: Record<string, unknown>;
}

export interface OcrExtractionOutput {
  provider: "cashfree" | "way2api" | "digilocker" | "mock";
  mode: "live" | "sandbox" | "mock";
  confidence: number;
  extracted: OcrExtractedData;
  rawSummary: Record<string, unknown>;
}

export interface VerificationProviderAdapter {
  readonly name: "cashfree" | "way2api" | "digilocker" | "mock";
  readonly mode: "live" | "sandbox" | "mock";
  extractDocumentOcr(params: {
    docCode: string;
    mimeType: string;
    filename: string;
    bytes: Buffer;
  }): Promise<OcrExtractionOutput>;
  verifyPan(params: { pan: string; legalName?: string }): Promise<RegistryVerificationResult>;
  verifyGstin(params: { gstin: string; legalName?: string }): Promise<RegistryVerificationResult>;
}
