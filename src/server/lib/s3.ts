import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerEnv } from "@/server/config/env";
import { ServiceUnavailableError } from "./http";

let cachedS3: S3Client | null = null;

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

export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; key: string }> {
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
}
