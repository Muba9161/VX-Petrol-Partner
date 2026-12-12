import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerEnv } from "@/server/config/env";
import {
  ALLOWED_DOC_MIMES,
  MAX_DOC_BYTES,
  type AllowedDocMime,
} from "@/server/documents/file-validation";
import {
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "./http";

let cachedS3: S3Client | null = null;
let cachedS3Key: string | null = null;

const PLACEHOLDER_KEYS = new Set([
  "replace-with-access-key",
  "replace-with-secret-key",
]);

const INLINE_SAFE_MIMES = new Set<string>(ALLOWED_DOC_MIMES);

export function getLocalStorageRoot(): string {
  return path.resolve(process.cwd(), ".local-storage");
}

export function isS3Configured(): boolean {
  const env = getServerEnv();
  const configured = Boolean(
    env.S3_BUCKET &&
      env.S3_ACCESS_KEY_ID &&
      env.S3_SECRET_ACCESS_KEY &&
      !PLACEHOLDER_KEYS.has(env.S3_ACCESS_KEY_ID) &&
      !PLACEHOLDER_KEYS.has(env.S3_SECRET_ACCESS_KEY),
  );
  if (!configured && env.NODE_ENV === "production") {
    throw new ServiceUnavailableError(
      "STORAGE_UNCONFIGURED",
      "Object storage (S3) must be configured in production.",
    );
  }
  return configured;
}

export function resolveLocalStoragePath(key: string): string {
  if (!key || key.includes("\0") || key.includes("\\") || key.startsWith("/")) {
    throw new ValidationError("Invalid storage key.");
  }
  const segments = key.split("/").filter(Boolean);
  if (segments.length === 0 || segments.some((s) => s === "." || s === "..")) {
    throw new ValidationError("Invalid storage key.");
  }
  const root = getLocalStorageRoot();
  const resolved = path.resolve(root, ...segments);
  if (!resolved.startsWith(`${root}${path.sep}`)) {
    throw new ValidationError("Invalid storage key path.");
  }
  return resolved;
}

function signLocalPayload(payload: string): string {
  const { JWT_SECRET } = getServerEnv();
  return crypto.createHmac("sha256", JWT_SECRET).update(payload).digest("base64url");
}

function verifyLocalSignature(payload: string, sig: string | null): boolean {
  if (!sig) return false;
  const expected = signLocalPayload(payload);
  const actualBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function parseExpiry(expParam: string | null): number {
  const exp = Number(expParam);
  if (!Number.isFinite(exp) || exp <= 0) {
    throw new ForbiddenError("Invalid or malformed storage signature expiration.");
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (exp < nowSeconds) {
    throw new ForbiddenError("Presigned storage URL has expired.");
  }
  return exp;
}

function sanitizeDisplayFilename(filename: string): string {
  return filename.replace(/[\r\n\0\x00-\x1f\x7f/\\]+/g, "_").trim() || "document";
}

function encodeRfc5987(value: string): string {
  return encodeURIComponent(value).replace(
    /['()*!]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * Formats an ASCII-safe Content-Disposition header with RFC 5987 UTF-8 filename*
 * so non-Latin-1 filenames never fail header encoding or cause browser MIME sniffing.
 */
export function buildSafeContentDisposition(filename: string, contentType: string): string {
  const cleaned = sanitizeDisplayFilename(filename);
  const dotIdx = cleaned.lastIndexOf(".");
  const ext = dotIdx > 0 ? cleaned.slice(dotIdx).replace(/[^a-zA-Z0-9.]/g, "") : "";
  const stem = dotIdx > 0 ? cleaned.slice(0, dotIdx) : cleaned;
  const asciiStem = stem
    .replace(/["\\;]/g, "_")
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  const asciiFallback = `${asciiStem || "document"}${ext}`;
  const dispositionType = INLINE_SAFE_MIMES.has(contentType.toLowerCase())
    ? "inline"
    : "attachment";

  return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodeRfc5987(cleaned)}`;
}

export function resolveSafeDownloadContentType(contentType: string | undefined, key: string): string {
  const candidate = (contentType ?? contentTypeForLocalKey(key)).toLowerCase();
  return INLINE_SAFE_MIMES.has(candidate) ? candidate : "application/octet-stream";
}

export function verifyLocalUploadRequest(params: {
  key: string | null;
  contentType: string | null;
  contentLength: string | null;
  exp: string | null;
  sig: string | null;
}): { key: string; contentType: string; contentLength: number; filePath: string } {
  const { key, contentType, contentLength, exp, sig } = params;
  if (!key || !contentType || !contentLength) {
    throw new ValidationError("Missing required storage parameters.");
  }
  if (!ALLOWED_DOC_MIMES.includes(contentType as AllowedDocMime)) {
    throw new ValidationError("Unsupported file MIME type for upload.");
  }
  const expectedLength = Number(contentLength);
  if (!Number.isInteger(expectedLength) || expectedLength <= 0 || expectedLength > MAX_DOC_BYTES) {
    throw new ValidationError("Invalid signed upload Content-Length.");
  }
  const filePath = resolveLocalStoragePath(key);
  const validExp = parseExpiry(exp);
  const payload = `upload:${key}:${contentType}:${expectedLength}:${validExp}`;
  if (!verifyLocalSignature(payload, sig)) {
    throw new ForbiddenError("Invalid upload signature.");
  }
  return { key, contentType, contentLength: expectedLength, filePath };
}

export function verifyLocalDownloadRequest(params: {
  key: string | null;
  filename: string | null;
  exp: string | null;
  sig: string | null;
}): { key: string; filename: string; filePath: string } {
  const { key, filename, exp, sig } = params;
  if (!key || !filename) {
    throw new ValidationError("Missing required storage parameters.");
  }
  const safeFilename = sanitizeDisplayFilename(filename);
  const filePath = resolveLocalStoragePath(key);
  const validExp = parseExpiry(exp);
  const payload = `download:${key}:${safeFilename}:${validExp}`;
  if (!verifyLocalSignature(payload, sig)) {
    throw new ForbiddenError("Invalid download signature.");
  }
  return { key, filename: safeFilename, filePath };
}

export async function deleteLocalObjectBytes(params: { key: string }): Promise<void> {
  const filePath = resolveLocalStoragePath(params.key);
  try {
    await fs.unlink(filePath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return;
    throw new ServiceUnavailableError(
      "STORAGE_DELETE_FAILED",
      "Could not remove invalid object from local storage.",
    );
  }
}

export async function writeLocalObjectBytes(params: {
  key: string;
  bytes: Buffer;
}): Promise<void> {
  const filePath = resolveLocalStoragePath(params.key);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, params.bytes);
}

export async function readLocalObjectBytes(params: {
  key: string;
  maxBytes: number;
}): Promise<Buffer> {
  const filePath = resolveLocalStoragePath(params.key);
  try {
    const stat = await fs.stat(filePath);
    if (stat.size > params.maxBytes) {
      throw new ValidationError("File exceeds the 5 MB maximum size limit.");
    }
    const buf = await fs.readFile(filePath);
    if (buf.length > params.maxBytes) {
      throw new ValidationError("File exceeds the 5 MB maximum size limit.");
    }
    return buf;
  } catch (err) {
    if (err instanceof ValidationError || err instanceof NotFoundError) {
      throw err;
    }
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      throw new NotFoundError("Uploaded file was not found in storage.");
    }
    throw new ServiceUnavailableError(
      "STORAGE_READ_FAILED",
      "Could not verify uploaded object in local storage.",
    );
  }
}

export function contentTypeForLocalKey(key: string): string {
  const ext = path.extname(key).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "application/octet-stream";
}

export interface S3StorageAdapter {
  createPresignedUploadUrl(params: {
    key: string;
    contentType: string;
    contentLength: number;
    expiresInSeconds?: number;
  }): Promise<{ uploadUrl: string; key: string }>;
  createPresignedDownloadUrl(params: {
    key: string;
    filename: string;
    contentType?: string;
    expiresInSeconds?: number;
  }): Promise<string>;
  readObjectBytes(params: { key: string; maxBytes: number }): Promise<Buffer>;
  deleteObject(params: { key: string }): Promise<void>;
}

export function getS3Client(): { client: S3Client; bucket: string } {
  const env = getServerEnv();
  if (!isS3Configured() || !env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    throw new ServiceUnavailableError(
      "STORAGE_UNCONFIGURED",
      "Object storage credentials are not configured.",
    );
  }
  const cacheKey = `${env.S3_REGION}|${env.S3_ENDPOINT ?? ""}|${env.S3_BUCKET}|${env.S3_ACCESS_KEY_ID}`;
  if (!cachedS3 || cachedS3Key !== cacheKey) {
    cachedS3 = new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
      forcePathStyle: Boolean(env.S3_ENDPOINT && !env.S3_ENDPOINT.includes("amazonaws.com")),
    });
    cachedS3Key = cacheKey;
  }
  return { client: cachedS3, bucket: env.S3_BUCKET };
}

const defaultS3Adapter: S3StorageAdapter = {
  async createPresignedUploadUrl(params) {
    if (!ALLOWED_DOC_MIMES.includes(params.contentType as AllowedDocMime)) {
      throw new ValidationError("Unsupported file MIME type for upload.");
    }
    if (
      !Number.isInteger(params.contentLength) ||
      params.contentLength <= 0 ||
      params.contentLength > MAX_DOC_BYTES
    ) {
      throw new ValidationError("File size must be between 1 byte and 5 MB.");
    }

    if (!isS3Configured()) {
      const exp = Math.floor(Date.now() / 1000) + (params.expiresInSeconds ?? 300);
      const sig = signLocalPayload(
        `upload:${params.key}:${params.contentType}:${params.contentLength}:${exp}`,
      );
      const uploadUrl =
        `/api/v1/documents/local-upload` +
        `?key=${encodeURIComponent(params.key)}` +
        `&ct=${encodeURIComponent(params.contentType)}` +
        `&len=${params.contentLength}` +
        `&exp=${exp}` +
        `&sig=${encodeURIComponent(sig)}`;
      return { uploadUrl, key: params.key };
    }

    const { client, bucket } = getS3Client();
    const cmd = new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      ContentType: params.contentType,
      ContentLength: params.contentLength,
    });
    const uploadUrl = await getSignedUrl(client, cmd, {
      expiresIn: params.expiresInSeconds ?? 300,
      signableHeaders: new Set(["content-type", "content-length"]),
      unhoistableHeaders: new Set(["content-type", "content-length"]),
    });
    return { uploadUrl, key: params.key };
  },

  async createPresignedDownloadUrl(params) {
    const safeFilename = sanitizeDisplayFilename(params.filename);
    const resolvedContentType = resolveSafeDownloadContentType(params.contentType, params.key);
    const contentDisposition = buildSafeContentDisposition(safeFilename, resolvedContentType);

    if (!isS3Configured()) {
      const exp = Math.floor(Date.now() / 1000) + (params.expiresInSeconds ?? 60);
      const sig = signLocalPayload(`download:${params.key}:${safeFilename}:${exp}`);
      return (
        `/api/v1/documents/local-file` +
        `?key=${encodeURIComponent(params.key)}` +
        `&fn=${encodeURIComponent(safeFilename)}` +
        `&exp=${exp}` +
        `&sig=${encodeURIComponent(sig)}`
      );
    }

    const { client, bucket } = getS3Client();
    const cmd = new GetObjectCommand({
      Bucket: bucket,
      Key: params.key,
      ResponseContentType: resolvedContentType,
      ResponseContentDisposition: contentDisposition,
    });
    return getSignedUrl(client, cmd, {
      expiresIn: params.expiresInSeconds ?? 60,
    });
  },

  async readObjectBytes(params) {
    if (!isS3Configured()) {
      return readLocalObjectBytes(params);
    }

    const { client, bucket } = getS3Client();
    try {
      const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: params.key }));
      if (typeof head.ContentLength === "number" && head.ContentLength > params.maxBytes) {
        throw new ValidationError("File exceeds the 5 MB maximum size limit.");
      }

      const obj = await client.send(new GetObjectCommand({ Bucket: bucket, Key: params.key }));
      if (!obj.Body) {
        throw new NotFoundError("Uploaded file was not found in storage.");
      }

      const chunks: Buffer[] = [];
      let total = 0;
      const bodyStream = obj.Body as AsyncIterable<Uint8Array>;
      for await (const chunk of bodyStream) {
        const buf = Buffer.from(chunk);
        total += buf.length;
        if (total > params.maxBytes) {
          throw new ValidationError("File exceeds the 5 MB maximum size limit.");
        }
        chunks.push(buf);
      }
      return Buffer.concat(chunks);
    } catch (err) {
      if (err instanceof ValidationError || err instanceof NotFoundError) {
        throw err;
      }
      const name = err instanceof Error ? err.name : "";
      if (name === "NoSuchKey" || name === "NotFound") {
        throw new NotFoundError("Uploaded file was not found in storage.");
      }
      throw new ServiceUnavailableError(
        "STORAGE_READ_FAILED",
        "Could not verify uploaded object in storage.",
      );
    }
  },
  async deleteObject(params) {
    if (!isS3Configured()) {
      return deleteLocalObjectBytes(params);
    }

    const { client, bucket } = getS3Client();
    try {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: params.key }));
    } catch {
      throw new ServiceUnavailableError(
        "STORAGE_DELETE_FAILED",
        "Could not delete object from storage.",
      );
    }
  },
};

let activeS3Adapter: S3StorageAdapter = defaultS3Adapter;

export function setS3StorageAdapter(adapter: S3StorageAdapter | null): void {
  activeS3Adapter = adapter ?? defaultS3Adapter;
}

export function getS3StorageAdapter(): S3StorageAdapter {
  return activeS3Adapter;
}

export function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  contentLength: number;
  expiresInSeconds?: number;
}) {
  return activeS3Adapter.createPresignedUploadUrl(params);
}

export function createPresignedDownloadUrl(params: {
  key: string;
  filename: string;
  contentType?: string;
  expiresInSeconds?: number;
}) {
  return activeS3Adapter.createPresignedDownloadUrl(params);
}

export function readS3ObjectBytes(params: { key: string; maxBytes: number }) {
  return activeS3Adapter.readObjectBytes(params);
}

export function deleteS3Object(params: { key: string }) {
  return activeS3Adapter.deleteObject(params);
}
