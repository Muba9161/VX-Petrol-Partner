import type {
  OcrExtractionOutput,
  RegistryVerificationResult,
  VerificationProviderAdapter,
} from "./verification.types";

/** Feature-flagged DigiLocker adapter contract (ready for OAuth/Pull integration). */
export class DigilockerAdapter implements VerificationProviderAdapter {
  readonly name = "digilocker" as const;
  readonly mode = "mock" as const;

  async extractDocumentOcr(params: {
    docCode: string;
    mimeType: string;
    filename: string;
    bytes: Buffer;
  }): Promise<OcrExtractionOutput> {
    return {
      provider: "digilocker",
      mode: "mock",
      confidence: 0,
      extracted: {},
      rawSummary: { reason: "DIGILOCKER_DISABLED_OR_STUB", docCode: params.docCode },
    };
  }

  async verifyPan(): Promise<RegistryVerificationResult> {
    return {
      provider: "digilocker",
      mode: "mock",
      matched: false,
      details: { reason: "DIGILOCKER_DISABLED_OR_STUB" },
    };
  }

  async verifyGstin(): Promise<RegistryVerificationResult> {
    return {
      provider: "digilocker",
      mode: "mock",
      matched: false,
      details: { reason: "DIGILOCKER_DISABLED_OR_STUB" },
    };
  }
}
