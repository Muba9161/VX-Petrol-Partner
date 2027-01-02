import { beforeAll, describe, expect, it } from "vitest";
import { resetServerEnvCache } from "@/server/config/env";
import {
  acquireVerificationLock,
  runVerificationPipeline,
  type VerificationLockDeps,
} from "@/server/documents/verification.processor";
import { setVerificationAdapterForTest } from "@/server/integrations";
import { encryptPan } from "@/server/lib/crypto";

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/test_db";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.JWT_SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";
  process.env.OTP_PEPPER = "test-otp-pepper-at-least-16-chars";
  resetServerEnvCache();
});

describe("Verification processor & non-auto-approval rules", () => {
  it("enforces Redis idempotency lock per document version", async () => {
    const seen = new Set<string>();
    const lockStore: VerificationLockDeps = {
      async set(key) {
        if (seen.has(key)) return null;
        seen.add(key);
        return "OK";
      },
    };

    expect(await acquireVerificationLock("ver-1", lockStore)).toBe(true);
    expect(await acquireVerificationLock("ver-1", lockStore)).toBe(false);
    expect(await acquireVerificationLock("ver-2", lockStore)).toBe(true);
  });

  it("never auto-verifies OMC, PESO, Legal Metrology, Fire NOC, or PCB documents on OCR alone", async () => {
    setVerificationAdapterForTest({
      name: "cashfree",
      mode: "live",
      async extractDocumentOcr() {
        return {
          provider: "cashfree",
          mode: "live",
          confidence: 0.99,
          extracted: {
            pan: "AABCA1234F",
            legalName: "Arjun Fuels Private Limited",
            pincode: "122001",
          },
          rawSummary: { ok: true },
        };
      },
      async verifyPan() {
        return { provider: "cashfree", mode: "live", matched: true, details: {} };
      },
      async verifyGstin() {
        return { provider: "cashfree", mode: "live", matched: true, details: {} };
      },
    });

    const entity = {
      legalName: "Arjun Fuels Private Limited",
      panEncrypted: encryptPan("AABCA1234F"),
      gstin: "06AABCA1234F1Z5",
    };
    const outlet = {
      id: "outlet-1",
      address: "NH-48 Gurugram",
      pincode: "122001",
    };

    const regulatoryCodes = [
      "OMC_DEALERSHIP_LOI",
      "PESO_EXPLOSIVE_LICENCE",
      "LEGAL_METROLOGY_CERT",
      "FIRE_SAFETY_NOC",
      "STATE_PCB_CONSENT",
    ];

    for (const docCode of regulatoryCodes) {
      const outcome = await runVerificationPipeline({
        docId: `doc-${docCode}`,
        docCode,
        needsReviewer: false, // Even if flag were false, ALWAYS_REVIEWER_DOC_CODES forces manual_review
        versionId: `ver-${docCode}`,
        mimeType: "application/pdf",
        filename: `${docCode}.pdf`,
        bytes: Buffer.from("%PDF-1.4\n"),
        entity,
        outlet,
      });
      expect(outcome.nextStatus).toBe("manual_review");
    }

    // Non-reviewer PAN with live match and 0 mismatches moves to registry_matched (still not auto-verified)
    const panOutcome = await runVerificationPipeline({
      docId: "doc-pan",
      docCode: "ENTITY_PAN",
      needsReviewer: false,
      versionId: "ver-pan",
      mimeType: "application/pdf",
      filename: "pan.pdf",
      bytes: Buffer.from("%PDF-1.4\n"),
      entity,
      outlet,
    });
    expect(panOutcome.nextStatus).toBe("registry_matched");

    setVerificationAdapterForTest(null);
  });

  it("routes documents to manual_review when verification adapter is in mock mode", async () => {
    setVerificationAdapterForTest(null); // default Cashfree without credentials -> mode: "mock"
    const outcome = await runVerificationPipeline({
      docId: "doc-pan",
      docCode: "ENTITY_PAN",
      needsReviewer: false,
      versionId: "ver-pan-mock",
      mimeType: "application/pdf",
      filename: "pan.pdf",
      bytes: Buffer.from("%PDF-1.4\n"),
      entity: {
        legalName: "Arjun Fuels Private Limited",
        panEncrypted: encryptPan("AABCA1234F"),
        gstin: null,
      },
      outlet: {
        id: "outlet-1",
        address: "NH-48 Gurugram",
        pincode: "122001",
      },
    });
    expect(outcome.nextStatus).toBe("manual_review");
  });
});
