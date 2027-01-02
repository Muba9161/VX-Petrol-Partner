import crypto from "node:crypto";
import { ValidationError } from "@/server/lib/http";

export const ALLOWED_DOC_MIMES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedDocMime = (typeof ALLOWED_DOC_MIMES)[number];

export const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(slice: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < slice.length; i += 1) {
    c = CRC32_TABLE[(c ^ slice[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

const PDF_FORBIDDEN_PATTERNS: RegExp[] = [
  /<script[\s>/]/i,
  /<\/script>/i,
  /<iframe[\s>/]/i,
  /<svg[\s>/]/i,
  /<html[\s>/]/i,
  /<body[\s>/]/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*text\/html/i,
  /\bon(?:load|error|click|mouseover|focus)\s*=/i,
  /\/JavaScript\b/i,
  /\/JS(?=[\s\[(<\/]|$)/,
  /\/Launch(?=[\s\[(<\/]|$)/,
  /\/OpenAction(?=[\s\[(<\/]|$)/,
  /\/RichMedia(?=[\s\[(<\/]|$)/,
  /\/SubmitForm(?=[\s\[(<\/]|$)/,
];

function validatePdfStructure(bytes: Buffer): void {
  const text = bytes.toString("latin1");
  if (!/^%PDF-[12]\.\d/.test(text)) {
    throw new ValidationError("PDF file has an invalid header.");
  }
  if (!/\bobj\b/.test(text) || !/\bendobj\b/.test(text)) {
    throw new ValidationError("PDF file is missing valid document object structure.");
  }
  const eofIndex = text.lastIndexOf("%%EOF");
  if (eofIndex === -1 || bytes.length - eofIndex > 1024) {
    throw new ValidationError("PDF file is truncated or missing %%EOF marker.");
  }
  const trailing = text.slice(eofIndex + 5);
  if (/[^\r\n\t \0]/.test(trailing)) {
    throw new ValidationError("PDF file contains unexpected trailing content after %%EOF.");
  }
  for (const pattern of PDF_FORBIDDEN_PATTERNS) {
    if (pattern.test(text)) {
      throw new ValidationError(
        "PDF contains active scripts, HTML, or unsafe action payloads and was rejected.",
      );
    }
  }
}

function validatePngStructure(bytes: Buffer): void {
  if (bytes.length < 8 + 12 + 13 + 12) {
    throw new ValidationError("PNG file is truncated or too small.");
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      throw new ValidationError("PNG signature is invalid.");
    }
  }

  let offset = 8;
  let chunkIndex = 0;
  let seenIhdr = false;
  let seenIend = false;

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) {
      throw new ValidationError("PNG file has a truncated chunk.");
    }
    const length = bytes.readUInt32BE(offset);
    const chunkType = bytes.subarray(offset + 4, offset + 8).toString("ascii");
    if (!/^[A-Za-z]{4}$/.test(chunkType)) {
      throw new ValidationError("PNG contains an invalid chunk type.");
    }
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const crcEnd = dataEnd + 4;
    if (crcEnd > bytes.length) {
      throw new ValidationError("PNG chunk length exceeds file bounds.");
    }

    const expectedCrc = bytes.readUInt32BE(dataEnd);
    const actualCrc = crc32(bytes.subarray(offset + 4, dataEnd));
    if (actualCrc !== expectedCrc) {
      throw new ValidationError("PNG file failed chunk CRC integrity verification.");
    }

    if (chunkIndex === 0) {
      if (chunkType !== "IHDR" || length !== 13) {
        throw new ValidationError("PNG file must start with a valid 13-byte IHDR chunk.");
      }
      const width = bytes.readUInt32BE(dataStart);
      const height = bytes.readUInt32BE(dataStart + 4);
      if (width === 0 || height === 0) {
        throw new ValidationError("PNG image dimensions cannot be zero.");
      }
      seenIhdr = true;
    }

    offset = crcEnd;
    chunkIndex += 1;

    if (chunkType === "IEND") {
      if (length !== 0 || offset !== bytes.length) {
        throw new ValidationError("PNG file contains invalid trailing data after IEND.");
      }
      seenIend = true;
      break;
    }
  }

  if (!seenIhdr || !seenIend) {
    throw new ValidationError("PNG file is missing required IHDR or IEND chunks.");
  }
}

function validateJpegStructure(bytes: Buffer): void {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new ValidationError("JPEG file header is invalid.");
  }

  let offset = 2;
  let seenSof = false;
  let seenSos = false;
  let seenEoi = false;

  while (offset < bytes.length) {
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) break;
    const marker = bytes[offset]!;
    offset += 1;

    if (marker === 0xd9) {
      seenEoi = true;
      const trailing = bytes.subarray(offset);
      for (const b of trailing) {
        if (b !== 0x00 && b !== 0x0a && b !== 0x0d && b !== 0x20) {
          throw new ValidationError("JPEG file contains trailing content after EOI marker.");
        }
      }
      break;
    }

    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue;
    }

    if (offset + 2 > bytes.length) {
      throw new ValidationError("JPEG segment header is truncated.");
    }
    const segLen = bytes.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > bytes.length) {
      throw new ValidationError("JPEG marker segment length is out of bounds.");
    }

    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isSof) {
      if (segLen < 8) {
        throw new ValidationError("JPEG SOF segment is malformed.");
      }
      const height = bytes.readUInt16BE(offset + 3);
      const width = bytes.readUInt16BE(offset + 5);
      if (height === 0 || width === 0) {
        throw new ValidationError("JPEG image dimensions cannot be zero.");
      }
      seenSof = true;
    }

    offset += segLen;

    if (marker === 0xda) {
      seenSos = true;
      while (offset < bytes.length) {
        if (bytes[offset] === 0xff) {
          if (offset + 1 >= bytes.length) {
            throw new ValidationError("JPEG scan stream ended abruptly.");
          }
          const next = bytes[offset + 1]!;
          if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
            offset += 2;
            continue;
          }
          if (next === 0xff) {
            offset += 1;
            continue;
          }
          break;
        }
        offset += 1;
      }
    }
  }

  if (!seenEoi || !seenSof || !seenSos) {
    throw new ValidationError("JPEG file is truncated or missing required image frame markers.");
  }
}

function validateWebpStructure(bytes: Buffer): void {
  if (bytes.length < 20) {
    throw new ValidationError("WebP file is truncated or too small.");
  }
  const riff = bytes.subarray(0, 4).toString("ascii");
  const webp = bytes.subarray(8, 12).toString("ascii");
  if (riff !== "RIFF" || webp !== "WEBP") {
    throw new ValidationError("WebP RIFF header is invalid.");
  }
  const declaredRiffSize = bytes.readUInt32LE(4);
  if (declaredRiffSize !== bytes.length - 8) {
    throw new ValidationError("WebP container length does not match actual file size.");
  }

  let offset = 12;
  let hasImageChunk = false;
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) {
      throw new ValidationError("WebP chunk header is truncated.");
    }
    const fourCc = bytes.subarray(offset, offset + 4).toString("ascii");
    const chunkSize = bytes.readUInt32LE(offset + 4);
    const padded = chunkSize + (chunkSize % 2);
    if (offset + 8 + chunkSize > bytes.length || offset + 8 + padded > bytes.length + 1) {
      throw new ValidationError("WebP chunk exceeds file boundaries.");
    }
    if (fourCc === "VP8 " || fourCc === "VP8L" || fourCc === "VP8X") {
      hasImageChunk = true;
    }
    offset += 8 + padded;
  }

  if (!hasImageChunk || offset !== bytes.length) {
    throw new ValidationError("WebP file is missing valid VP8/VP8L image data.");
  }
}

export function extensionForMime(mime: AllowedDocMime): string {
  switch (mime) {
    case "application/pdf":
      return "pdf";
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
  }
}

export function detectMimeFromMagicBytes(bytes: Buffer): AllowedDocMime | null {
  if (bytes.length < 4) return null;

  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "application/pdf";
  }

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === PNG_SIGNATURE[0] &&
    bytes[1] === PNG_SIGNATURE[1] &&
    bytes[2] === PNG_SIGNATURE[2] &&
    bytes[3] === PNG_SIGNATURE[3] &&
    bytes[4] === PNG_SIGNATURE[4] &&
    bytes[5] === PNG_SIGNATURE[5] &&
    bytes[6] === PNG_SIGNATURE[6] &&
    bytes[7] === PNG_SIGNATURE[7]
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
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
      "File content does not match a valid PDF, JPG, PNG, or WebP document.",
    );
  }

  switch (detected) {
    case "application/pdf":
      validatePdfStructure(bytes);
      break;
    case "image/png":
      validatePngStructure(bytes);
      break;
    case "image/jpeg":
      validateJpegStructure(bytes);
      break;
    case "image/webp":
      validateWebpStructure(bytes);
      break;
  }

  const sha256Checksum = crypto.createHash("sha256").update(bytes).digest("hex");
  return {
    actualMime: detected,
    sha256Checksum,
    byteSize: bytes.length,
  };
}
