import crypto from "node:crypto";
import type { DocumentStatus } from "@/db/schema/enums";
import { getVerificationAdapter, type RegistryVerificationResult } from "@/server/integrations";
import { decryptPan } from "@/server/lib/crypto";
import { getRedis } from "@/server/redis/client";
import { ALWAYS_REVIEWER_DOC_CODES } from "./checklist.rules";
import { evaluateCrossDocumentMismatches } from "./matcher.service";

export interface VerificationLockDeps {
  set(
    key: string,
    value: string,
    mode: "EX",
    ttlSeconds: number,
    condition: "NX",
  ): Promise<string | null>;
}

const LOCK_TTL_SECONDS = 120;

export function verificationLockKey(versionId: string): string {
  return `doc:verify:${versionId}`;
}

export async function acquireVerificationLock(
  versionId: string,
  lockStore?: VerificationLockDeps,
): Promise<boolean> {
  try {
    const redis = lockStore ?? (getRedis() as unknown as VerificationLockDeps);
    const res = await redis.set(verificationLockKey(versionId), "1", "EX", LOCK_TTL_SECONDS, "NX");
    return res === "OK";
  } catch {
    // Allow processing to proceed if Redis is momentarily unavailable in dev
    return lockStore ? false : true;
  }
}

export interface ProcessDocumentInput {
  docId: string;
  docCode: string;
  needsReviewer: boolean;
  versionId: string;
  mimeType: string;
  filename: string;
  bytes: Buffer;
  entity: {
    legalName: string;
    panEncrypted: string;
    gstin: string | null;
  };
  outlet: {
    id: string;
    address: string;
    pincode: string;
  };
}

export interface VerificationOutcome {
  correlationId: string;
  nextStatus: DocumentStatus;
  ocrExtractedJson: Record<string, unknown>;
  ocrConfidence: number;
  providerVerificationJson: Record<string, unknown>;
  mismatchFlags: ReturnType<typeof evaluateCrossDocumentMismatches>;
  extractedExpiryDate: Date | null;
}

export async function runVerificationPipeline(
  input: ProcessDocumentInput,
): Promise<VerificationOutcome> {
  const correlationId = crypto.randomUUID();
  const adapter = getVerificationAdapter();
  const ocr = await adapter.extractDocumentOcr({
    docCode: input.docCode,
    mimeType: input.mimeType,
    filename: input.filename,
    bytes: input.bytes,
  });

  const panPlain = decryptPan(input.entity.panEncrypted);
  let registryResult: RegistryVerificationResult | null = null;

  if (input.docCode === "ENTITY_PAN") {
    const panToCheck = ocr.extracted.pan || panPlain;
    registryResult = await adapter.verifyPan({
      pan: panToCheck,
      legalName: input.entity.legalName,
    });
  } else if (input.docCode === "GSTIN_CERT" && (ocr.extracted.gstin || input.entity.gstin)) {
    registryResult = await adapter.verifyGstin({
      gstin: ocr.extracted.gstin || input.entity.gstin!,
      legalName: input.entity.legalName,
    });
  }

  const mismatchFlags = evaluateCrossDocumentMismatches({
    extracted: ocr.extracted,
    entity: {
      legalName: input.entity.legalName,
      panPlain,
      gstin: input.entity.gstin,
    },
    outlet: {
      address: input.outlet.address,
      pincode: input.outlet.pincode,
    },
  });

  const mustReview =
    input.needsReviewer ||
    ALWAYS_REVIEWER_DOC_CODES.has(input.docCode) ||
    ocr.mode === "mock" ||
    ocr.confidence < 0.85 ||
    mismatchFlags.length > 0 ||
    (registryResult !== null && !registryResult.matched);

  let nextStatus: DocumentStatus;
  if (mustReview) {
    nextStatus = "manual_review";
  } else if (registryResult?.matched) {
    nextStatus = "registry_matched";
  } else {
    nextStatus = "partially_verified";
  }

  let extractedExpiryDate: Date | null = null;
  if (ocr.extracted.expiryDate) {
    const parsed = new Date(ocr.extracted.expiryDate);
    if (!Number.isNaN(parsed.getTime())) {
      extractedExpiryDate = parsed;
    }
  }

  return {
    correlationId,
    nextStatus,
    ocrExtractedJson: ocr.extracted as Record<string, unknown>,
    ocrConfidence: ocr.confidence,
    providerVerificationJson: {
      correlationId,
      provider: ocr.provider,
      mode: ocr.mode,
      ocrSummary: ocr.rawSummary,
      registry: registryResult,
    },
    mismatchFlags,
    extractedExpiryDate,
  };
}
