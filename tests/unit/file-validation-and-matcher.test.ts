import { describe, expect, it } from "vitest";
import {
  detectMimeFromMagicBytes,
  MAX_DOC_BYTES,
  validateUploadedFileBytes,
} from "@/server/documents/file-validation";
import { evaluateCrossDocumentMismatches } from "@/server/documents/matcher.service";
import { ValidationError } from "@/server/lib/http";

const VALID_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", "utf8");
const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe("File magic-byte & size validation", () => {
  it("accepts genuine PDF, JPEG, and PNG buffers and computes SHA-256", () => {
    const pdf = validateUploadedFileBytes({ bytes: VALID_PDF, claimedMime: "application/pdf" });
    expect(pdf.actualMime).toBe("application/pdf");
    expect(pdf.sha256Checksum).toHaveLength(64);

    const jpg = validateUploadedFileBytes({ bytes: VALID_JPEG, claimedMime: "image/jpeg" });
    expect(jpg.actualMime).toBe("image/jpeg");

    const png = validateUploadedFileBytes({ bytes: VALID_PNG, claimedMime: "image/png" });
    expect(png.actualMime).toBe("image/png");
  });

  it("rejects spoofed MIME types, empty files, and oversized >5MB files", () => {
    const spoofedHtml = Buffer.from("<html><script>alert(1)</script></html>", "utf8");
    expect(detectMimeFromMagicBytes(spoofedHtml)).toBeNull();
    expect(() =>
      validateUploadedFileBytes({ bytes: spoofedHtml, claimedMime: "application/pdf" }),
    ).toThrow(ValidationError);

    // PNG bytes claiming to be JPEG
    expect(() =>
      validateUploadedFileBytes({ bytes: VALID_PNG, claimedMime: "image/jpeg" }),
    ).toThrow(ValidationError);

    // Empty file
    expect(() =>
      validateUploadedFileBytes({ bytes: Buffer.alloc(0), claimedMime: "application/pdf" }),
    ).toThrow(ValidationError);

    // Oversized (> 5 MB)
    const oversized = Buffer.concat([VALID_PDF, Buffer.alloc(MAX_DOC_BYTES)]);
    expect(() =>
      validateUploadedFileBytes({ bytes: oversized, claimedMime: "application/pdf" }),
    ).toThrow(ValidationError);
  });
});

describe("Cross-document matcher", () => {
  it("ignores minor formatting and Pvt Ltd / Private Limited variations", () => {
    const flags = evaluateCrossDocumentMismatches({
      extracted: {
        pan: "aabca1234f",
        gstin: "06AABCA1234F1Z5",
        legalName: "Arjun Fuels Pvt. Ltd.",
        pincode: "122001",
      },
      entity: {
        legalName: "Arjun Fuels Private Limited",
        panPlain: "AABCA1234F",
        gstin: "06AABCA1234F1Z5",
      },
      outlet: {
        address: "NH-48 Sector 37 Gurugram",
        pincode: "122001",
      },
    });
    expect(flags).toEqual([]);
  });

  it("flags material PAN, GSTIN, legal name, and pincode mismatches", () => {
    const flags = evaluateCrossDocumentMismatches({
      extracted: {
        pan: "ZZZZZ9999Z",
        gstin: "27ZZZZZ9999Z1Z1",
        legalName: "Completely Different Traders",
        pincode: "411045",
      },
      entity: {
        legalName: "Arjun Fuels Private Limited",
        panPlain: "AABCA1234F",
        gstin: "06AABCA1234F1Z5",
      },
      outlet: {
        address: "NH-48 Sector 37 Gurugram",
        pincode: "122001",
      },
    });

    expect(flags.map((f) => f.field)).toEqual(["pan", "gstin", "legalName", "pincode"]);
    expect(flags.find((f) => f.field === "pan")?.severity).toBe("critical");
    expect(flags.find((f) => f.field === "gstin")?.severity).toBe("critical");
  });
});
