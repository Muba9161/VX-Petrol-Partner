import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerEnv } from "@/server/config/env";
import {
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "./http";

let cachedS3: S3Client | null = null;

const PLACEHOLDER_KEYS = new Set([
  "replace-with-access-key",
  "replace-with-secret-key",
]);

export function getLocalStorageRoot(): string {
  return path.resolve(process.cwd(), ".local-storage");
}

export function isS3Configured(): boolean {
  const env = getServerEnv();
  if (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    return false;
  }
  if (
    PLACEHOLDER_KEYS.has(env.S3_ACCESS_KEY_ID) ||
    PLACEHOLDER_KEYS.has(env.S3_SECRET_ACCESS_KEY)
  ) {
    return false;
  }
  return true;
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

export function verifyLocalUploadRequest(params: {
  key: string | null;
  contentType: string | null;
  exp: string | null;
  sig: string | null;
}): { key: string; contentType: string; filePath: string } {
  const { key, contentType, exp, sig } = params;
  if (!key || !contentType) {
    throw new ValidationError("Missing required storage parameters.");
  }
  const filePath = resolveLocalStoragePath(key);
  const validExp = parseExpiry(exp);
  const payload = `upload:${key}:${contentType}:${validExp}`;
  if (!verifyLocalSignature(payload, sig)) {
    throw new ForbiddenError("Invalid upload signature.");
  }
  return { key, contentType, filePath };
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
  const safeFilename = filename.replace(/["\r\n]/g, "_");
  const filePath = resolveLocalStoragePath(key);
  const validExp = parseExpiry(exp);
  const payload = `download:${key}:${safeFilename}:${validExp}`;
  if (!verifyLocalSignature(payload, sig)) {
    throw new ForbiddenError("Invalid download signature.");
  }
  return { key, filename: safeFilename, filePath };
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
  return "application/octet-stream";
}

export interface S3StorageAdapter {
  createPresignedUploadUrl(params: {
    key: string;
    contentType: string;
    expiresInSeconds?: number;
  }): Promise<{ uploadUrl: string; key: string }>;
  createPresignedDownloadUrl(params: {
    key: string;
    filename: string;
    expiresInSeconds?: number;
  }): Promise<string>;
  readObjectBytes(params: { key: string; maxBytes: number }): Promise<Buffer>;
}

export function getS3Client(): { client: S3Client; bucket: string } {
  const env = getServerEnv();
  if (!isS3Configured() || !env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    throw new ServiceUnavailableError(
      "STORAGE_UNCONFIGURED",
      "Object storage credentials are not configured.",
    );
  }
  if (!cachedS3) {
    cachedS3 = new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
      forcePathStyle: Boolean(env.S3_ENDPOINT && !env.S3_ENDPOINT.includes("amazonaws.com")),
    });
  }
  return { client: cachedS3, bucket: env.S3_BUCKET };
}

const defaultS3Adapter: S3StorageAdapter = {
  async createPresignedUploadUrl(params) {
    if (!isS3Configured()) {
      const exp = Math.floor(Date.now() / 1000) + (params.expiresInSeconds ?? 300);
      const sig = signLocalPayload(`upload:${params.key}:${params.contentType}:${exp}`);
      const uploadUrl =
        `/api/v1/documents/local-upload` +
        `?key=${encodeURIComponent(params.key)}` +
        `&ct=${encodeURIComponent(params.contentType)}` +
        `&exp=${exp}` +
        `&sig=${encodeURIComponent(sig)}`;
      return { uploadUrl, key: params.key };
    }

    const { client, bucket } = getS3Client();
    const cmd = new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      ContentType: params.contentType,
    });
    const uploadUrl = await getSignedUrl(client, cmd, {
      expiresIn: params.expiresInSeconds ?? 300,
    });
    return { uploadUrl, key: params.key };
  },

  async createPresignedDownloadUrl(params) {
    const safeFilename = params.filename.replace(/["\r\n]/g, "_");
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
      ResponseContentDisposition: `inline; filename="${safeFilename}"`,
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
  expiresInSeconds?: number;
}) {
  return activeS3Adapter.createPresignedUploadUrl(params);
}

export function createPresignedDownloadUrl(params: {
  key: string;
  filename: string;
  expiresInSeconds?: number;
}) {
  return activeS3Adapter.createPresignedDownloadUrl(params);
}

export function readS3ObjectBytes(params: { key: string; maxBytes: number }) {
  return activeS3Adapter.readObjectBytes(params);
}
