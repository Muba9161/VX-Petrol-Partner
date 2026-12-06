import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerEnv } from "@/server/config/env";
import { NotFoundError, ServiceUnavailableError, ValidationError } from "./http";

let cachedS3: S3Client | null = null;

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
  if (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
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
    const { client, bucket } = getS3Client();
    const safeFilename = params.filename.replace(/["\r\n]/g, "_");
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
