import fs from "node:fs/promises";
import os from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as localFileGet } from "@/app/api/v1/documents/local-file/route";
import { PUT as localUploadPut } from "@/app/api/v1/documents/local-upload/route";
import { getServerEnv, resetServerEnvCache } from "@/server/config/env";
import { validateUploadedFileBytes } from "@/server/documents/file-validation";
import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  isS3Configured,
  readS3ObjectBytes,
  resolveLocalStoragePath,
  setS3StorageAdapter,
} from "@/server/lib/s3";

const ORIGINAL_ENV = { ...process.env };

function setTestBaseEnv(overrides: Record<string, string | undefined> = {}) {
  process.env = {
    ...ORIGINAL_ENV,
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/test",
    REDIS_URL: "redis://localhost:6379",
    JWT_SECRET: "test-jwt-secret-key-at-least-32-chars-long",
    OTP_PEPPER: "test-otp-pepper-at-least-16-chars",
    ...overrides,
  };
  resetServerEnvCache();
}

describe("env empty-string handling and local storage fallback", () => {
  const createdKeys: string[] = [];

  beforeEach(() => {
    setS3StorageAdapter(null);
    setTestBaseEnv({
      S3_BUCKET: "vx-petrol-partner-dev",
      S3_ACCESS_KEY_ID: "replace-with-access-key",
      S3_SECRET_ACCESS_KEY: "replace-with-secret-key",
      CASHFREE_CLIENT_ID: "",
      CASHFREE_CLIENT_SECRET: "",
      SMTP_PORT: "",
    });
  });

  afterEach(async () => {
    for (const key of createdKeys.splice(0, createdKeys.length)) {
      try {
        await fs.unlink(resolveLocalStoragePath(key));
      } catch {
        // Ignore cleanup misses
      }
    }
    process.env = { ...ORIGINAL_ENV };
    resetServerEnvCache();
  });

  it("treats empty strings for optional env vars as undefined and detects placeholder S3 keys", () => {
    const env = getServerEnv();
    expect(env.CASHFREE_CLIENT_ID).toBeUndefined();
    expect(env.CASHFREE_CLIENT_SECRET).toBeUndefined();
    expect(env.SMTP_PORT).toBeUndefined();
    expect(isS3Configured()).toBe(false);

    setTestBaseEnv({
      S3_BUCKET: "vx-petrol-partner-dev",
      S3_ACCESS_KEY_ID: "",
      S3_SECRET_ACCESS_KEY: "",
    });
    expect(getServerEnv().S3_ACCESS_KEY_ID).toBeUndefined();
    expect(isS3Configured()).toBe(false);
  });

  it("rejects unsafe path traversal keys in local storage", () => {
    expect(() => resolveLocalStoragePath("../secrets.txt")).toThrow();
    expect(() => resolveLocalStoragePath("/etc/passwd")).toThrow();
    expect(() => resolveLocalStoragePath("tenants\\bad\\key.pdf")).toThrow();
  });

  it("supports signed PUT local-upload, magic-byte inspection, and signed GET local-file round-trip", async () => {
    const key = `tenants/test-org/outlets/test-outlet/docs/test-doc/v1-${Date.now()}.pdf`;
    createdKeys.push(key);

    const { uploadUrl } = await createPresignedUploadUrl({
      key,
      contentType: "application/pdf",
      expiresInSeconds: 300,
    });
    expect(uploadUrl.startsWith("/api/v1/documents/local-upload?")).toBe(true);

    const samplePdf = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n",
      "utf8",
    );

    const putRes = await localUploadPut(
      new Request(`http://localhost:3000${uploadUrl}`, {
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
        body: samplePdf,
      }),
    );
    expect(putRes.status).toBe(200);

    const storedBytes = await readS3ObjectBytes({ key, maxBytes: 5 * 1024 * 1024 });
    expect(storedBytes.equals(samplePdf)).toBe(true);

    const validated = validateUploadedFileBytes({
      bytes: storedBytes,
      claimedMime: "application/pdf",
    });
    expect(validated.actualMime).toBe("application/pdf");

    const downloadUrl = await createPresignedDownloadUrl({
      key,
      filename: "sample-peso-license.pdf",
      expiresInSeconds: 60,
    });
    expect(downloadUrl.startsWith("/api/v1/documents/local-file?")).toBe(true);

    const getRes = await localFileGet(new Request(`http://localhost:3000${downloadUrl}`));
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("content-type")).toBe("application/pdf");
    expect(getRes.headers.get("content-disposition")).toContain("sample-peso-license.pdf");
    const downloadedBuf = Buffer.from(await getRes.arrayBuffer());
    expect(downloadedBuf.equals(samplePdf)).toBe(true);

    // Tampered signature must fail with 403
    const tamperedUrl = downloadUrl.replace(/sig=[^&]+/, "sig=tampered");
    const badRes = await localFileGet(new Request(`http://localhost:3000${tamperedUrl}`));
    expect(badRes.status).toBe(403);
  });

  it("disables local routes cleanly when real S3 credentials are configured", async () => {
    setTestBaseEnv({
      S3_BUCKET: "real-bucket",
      S3_ACCESS_KEY_ID: "AKIAIOSFODNN7EXAMPLE",
      S3_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    });
    expect(isS3Configured()).toBe(true);

    const res = await localUploadPut(
      new Request(`http://localhost:3000/api/v1/documents/local-upload?key=${encodeURIComponent(os.tmpdir())}`, {
        method: "PUT",
        body: Buffer.from("%PDF-1.4\n"),
      }),
    );
    expect(res.status).toBe(400);
  });
});
