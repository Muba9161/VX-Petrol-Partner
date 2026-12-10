import { NextResponse } from "next/server";
import { MAX_DOC_BYTES } from "@/server/documents/file-validation";
import { handleApiError, ValidationError } from "@/server/lib/http";
import {
  contentTypeForLocalKey,
  isS3Configured,
  readLocalObjectBytes,
  verifyLocalDownloadRequest,
} from "@/server/lib/s3";

export async function GET(req: Request) {
  try {
    if (isS3Configured()) {
      throw new ValidationError("Local download endpoint is disabled when S3 storage is configured.");
    }

    const url = new URL(req.url);
    const { key, filename } = verifyLocalDownloadRequest({
      key: url.searchParams.get("key"),
      filename: url.searchParams.get("fn"),
      exp: url.searchParams.get("exp"),
      sig: url.searchParams.get("sig"),
    });

    const bytes = await readLocalObjectBytes({ key, maxBytes: MAX_DOC_BYTES });
    const contentType = contentTypeForLocalKey(key);

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.length),
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
