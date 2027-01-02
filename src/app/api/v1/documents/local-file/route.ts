import { NextResponse } from "next/server";
import { MAX_DOC_BYTES } from "@/server/documents/file-validation";
import { handleApiError, NotFoundError, ValidationError } from "@/server/lib/http";
import {
  buildSafeContentDisposition,
  isS3Configured,
  readLocalObjectBytes,
  resolveSafeDownloadContentType,
  verifyLocalDownloadRequest,
} from "@/server/lib/s3";

export async function GET(req: Request) {
  try {
    if (process.env.NODE_ENV === "production") {
      throw new NotFoundError("Local file endpoint is disabled in production.");
    }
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
    const contentType = resolveSafeDownloadContentType(undefined, key);
    const contentDisposition = buildSafeContentDisposition(filename, contentType);

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(bytes.length),
        "Content-Disposition": contentDisposition,
        "Cache-Control": "private, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
