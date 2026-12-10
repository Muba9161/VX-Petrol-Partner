import crypto from "node:crypto";
import { ValidationError } from "@/server/lib/http";

export const ALLOWED_DOC_MIMES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export type AllowedDocMime = (typeof ALLOWED_DOC_MIMES)[number];

export const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

export function extensionForMime(mime: AllowedDocMime): string {
  switch (mime) {
    case "application/pdf":
      return "pdf";
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
  }
}

export function detectMimeFromMagicBytes(bytes: Buffer): AllowedDocMime | null {
  if (bytes.length < 4) return null;

  // %PDF
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "application/pdf";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  return null;
}

export function validateUploadedFileBytes(params: {
  bytes: Buffer;
  claimedMime: AllowedDocMime;
}): { actualMime: AllowedDocMime; sha256Checksum: string; byteSize: number } {
  const { bytes, claimedMime } = params;
  if (bytes.length === 0) {
    throw new ValidationError("Uploaded file is empty.");
  }
  if (bytes.length > MAX_DOC_BYTES) {
    throw new ValidationError("File exceeds the 5 MB maximum size limit.");
  }

  const detected = detectMimeFromMagicBytes(bytes);
  if (!detected || detected !== claimedMime) {
    throw new ValidationError(
      "File content does not match a valid PDF, JPG, or PNG document.",
    );
  }

  const sha256Checksum = crypto.createHash("sha256").update(bytes).digest("hex");
  return {
    actualMime: detected,
    sha256Checksum,
    byteSize: bytes.length,
  };
}
