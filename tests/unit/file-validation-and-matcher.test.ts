import { describe, expect, it } from "vitest";
import {
  detectMimeFromMagicBytes,
  MAX_DOC_BYTES,
  validateUploadedFileBytes,
} from "@/server/documents/file-validation";
import { evaluateCrossDocumentMismatches } from "@/server/documents/matcher.service";
import { ValidationError } from "@/server/lib/http";

const VALID_PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n", "utf8");

function buildMinimalJpeg(): Buffer {
  return Buffer.from([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00,
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x7f,
    0xff, 0xd9,
  ]);
}

function pngCrc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(pngCrc32(typeAndData), 0);
  return Buffer.concat([len, typeAndData, crc]);
}

function buildMinimalPng(): Buffer {
  const ihdr = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function buildMinimalWebp(): Buffer {
  const chunkData = Buffer.from([0x2f, 0x00, 0x00, 0x00]);
  const chunkSize = Buffer.alloc(4);
  chunkSize.writeUInt32LE(chunkData.length, 0);
  const vp8l = Buffer.concat([Buffer.from("VP8L", "ascii"), chunkSize, chunkData]);
  const riffSize = Buffer.alloc(4);
  riffSize.writeUInt32LE(4 + vp8l.length, 0);
  return Buffer.concat([
    Buffer.from("RIFF", "ascii"),
    riffSize,
    Buffer.from("WEBP", "ascii"),
    vp8l,
  ]);
}

const VALID_JPEG = buildMinimalJpeg();
const VALID_PNG = buildMinimalPng();
const VALID_WEBP = buildMinimalWebp();

describe("File full-structure & size validation", () => {
  it("accepts genuine PDF, JPEG, PNG, and WebP buffers and computes SHA-256", () => {
    const pdf = validateUploadedFileBytes({ bytes: VALID_PDF, claimedMime: "application/pdf" });
    expect(pdf.actualMime).toBe("application/pdf");
    expect(pdf.sha256Checksum).toHaveLength(64);

    const jpg = validateUploadedFileBytes({ bytes: VALID_JPEG, claimedMime: "image/jpeg" });
    expect(jpg.actualMime).toBe("image/jpeg");

    const png = validateUploadedFileBytes({ bytes: VALID_PNG, claimedMime: "image/png" });
    expect(png.actualMime).toBe("image/png");

    const webp = validateUploadedFileBytes({ bytes: VALID_WEBP, claimedMime: "image/webp" });
    expect(webp.actualMime).toBe("image/webp");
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

  it("rejects PDF HTML/script polyglots, truncated images, and trailing payloads", () => {
    const pdfWithScript = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<< /S /JavaScript /JS (app.alert(1)) >>\nendobj\n%%EOF\n",
      "utf8",
    );
    expect(() =>
      validateUploadedFileBytes({ bytes: pdfWithScript, claimedMime: "application/pdf" }),
    ).toThrow(ValidationError);

    const pdfWithTrailingHtml = Buffer.concat([
      VALID_PDF,
      Buffer.from("<html><script>alert(1)</script></html>", "utf8"),
    ]);
    expect(() =>
      validateUploadedFileBytes({ bytes: pdfWithTrailingHtml, claimedMime: "application/pdf" }),
    ).toThrow(ValidationError);

    // Truncated PNG (only magic bytes)
    expect(() =>
      validateUploadedFileBytes({
        bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
        claimedMime: "image/png",
      }),
    ).toThrow(ValidationError);

    // PNG with trailing script bytes after IEND
    expect(() =>
      validateUploadedFileBytes({
        bytes: Buffer.concat([VALID_PNG, Buffer.from("<script>alert(1)</script>", "utf8")]),
        claimedMime: "image/png",
      }),
    ).toThrow(ValidationError);

    // Truncated JPEG without EOI
    expect(() =>
      validateUploadedFileBytes({
        bytes: VALID_JPEG.subarray(0, VALID_JPEG.length - 4),
        claimedMime: "image/jpeg",
      }),
    ).toThrow(ValidationError);

    // Corrupt WebP with wrong RIFF length
    const badWebp = Buffer.from(VALID_WEBP);
    badWebp.writeUInt32LE(999, 4);
    expect(() =>
      validateUploadedFileBytes({ bytes: badWebp, claimedMime: "image/webp" }),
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
