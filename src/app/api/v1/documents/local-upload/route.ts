import { MAX_DOC_BYTES } from "@/server/documents/file-validation";
import { handleApiError, NotFoundError, ok, ValidationError } from "@/server/lib/http";
import {
  isS3Configured,
  verifyLocalUploadRequest,
  writeLocalObjectBytes,
} from "@/server/lib/s3";

export async function PUT(req: Request) {
  try {
    if (process.env.NODE_ENV === "production") {
      throw new NotFoundError("Local upload endpoint is disabled in production.");
    }
    if (isS3Configured()) {
      throw new ValidationError("Local upload endpoint is disabled when S3 storage is configured.");
    }

    const url = new URL(req.url);
    const { key, contentType, contentLength } = verifyLocalUploadRequest({
      key: url.searchParams.get("key"),
      contentType: url.searchParams.get("ct"),
      contentLength: url.searchParams.get("len"),
      exp: url.searchParams.get("exp"),
      sig: url.searchParams.get("sig"),
    });

    const headerMime = req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    if (headerMime && headerMime !== contentType.toLowerCase()) {
      throw new ValidationError("Uploaded Content-Type does not match signed upload URL.");
    }

    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length === 0) {
      throw new ValidationError("Uploaded file cannot be empty.");
    }
    if (buf.length > MAX_DOC_BYTES) {
      throw new ValidationError("File exceeds the 5 MB maximum size limit.");
    }
    if (buf.length !== contentLength) {
      throw new ValidationError("Uploaded file size does not match signed Content-Length.");
    }

    await writeLocalObjectBytes({ key, bytes: buf });
    return ok({ stored: true, key, byteSize: buf.length });
  } catch (err) {
    return handleApiError(err);
  }
}
