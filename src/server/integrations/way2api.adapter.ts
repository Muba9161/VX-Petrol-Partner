import type {
  OcrExtractionOutput,
  RegistryVerificationResult,
  VerificationProviderAdapter,
} from "./verification.types";

/** Feature-flagged Way2API adapter contract (placeholder until Phase 2+ activation). */
export class Way2ApiAdapter implements VerificationProviderAdapter {
  readonly name = "way2api" as const;
  readonly mode = "mock" as const;

  async extractDocumentOcr(params: {
    docCode: string;
    mimeType: string;
    filename: string;
    bytes: Buffer;
  }): Promise<OcrExtractionOutput> {
    return {
      provider: "way2api",
      mode: "mock",
      confidence: 0,
      extracted: {},
      rawSummary: { reason: "WAY2API_DISABLED_OR_STUB", docCode: params.docCode },
    };
  }

  async verifyPan(): Promise<RegistryVerificationResult> {
    return {
      provider: "way2api",
      mode: "mock",
      matched: false,
      details: { reason: "WAY2API_DISABLED_OR_STUB" },
    };
  }

  async verifyGstin(): Promise<RegistryVerificationResult> {
    return {
      provider: "way2api",
      mode: "mock",
      matched: false,
      details: { reason: "WAY2API_DISABLED_OR_STUB" },
    };
  }
}
