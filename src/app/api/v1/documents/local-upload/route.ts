import { MAX_DOC_BYTES } from "@/server/documents/file-validation";
import { handleApiError, ok, ValidationError } from "@/server/lib/http";
import {
  isS3Configured,
  verifyLocalUploadRequest,
  writeLocalObjectBytes,
} from "@/server/lib/s3";

export async function PUT(req: Request) {
  try {
    if (isS3Configured()) {
      throw new ValidationError("Local upload endpoint is disabled when S3 storage is configured.");
    }

    const url = new URL(req.url);
    const { key } = verifyLocalUploadRequest({
      key: url.searchParams.get("key"),
      contentType: url.searchParams.get("ct"),
      exp: url.searchParams.get("exp"),
      sig: url.searchParams.get("sig"),
    });

    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length === 0) {
      throw new ValidationError("Uploaded file cannot be empty.");
    }
    if (buf.length > MAX_DOC_BYTES) {
      throw new ValidationError("File exceeds the 5 MB maximum size limit.");
    }

    await writeLocalObjectBytes({ key, bytes: buf });
    return ok({ stored: true, key, byteSize: buf.length });
  } catch (err) {
    return handleApiError(err);
  }
}
