import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { createDocumentDownloadUrl } from "@/server/documents/document.service";
import { getClientIp, handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

const docIdSchema = z.string().uuid("Invalid document ID.");
const versionIdSchema = z.string().uuid("Invalid version ID.");

export async function GET(
  req: Request,
  context: { params: Promise<{ docId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { docId } = await context.params;
    const validDocId = parseWithSchema(docIdSchema, docId);
    const url = new URL(req.url);
    const rawVersionId = url.searchParams.get("versionId");
    const validVersionId = rawVersionId
      ? parseWithSchema(versionIdSchema, rawVersionId)
      : null;

    const result = await createDocumentDownloadUrl(ctx, validDocId, validVersionId, {
      ipAddress: getClientIp(req),
    });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
