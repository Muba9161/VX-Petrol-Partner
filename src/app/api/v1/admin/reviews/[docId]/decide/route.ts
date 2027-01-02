import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { decideDocumentReview } from "@/server/documents/document.service";
import { reviewDecisionSchema } from "@/server/documents/document.validation";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

const docIdSchema = z.string().uuid("Invalid document ID.");

export async function POST(
  req: Request,
  context: { params: Promise<{ docId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { docId } = await context.params;
    const validDocId = parseWithSchema(docIdSchema, docId);
    const body = parseWithSchema(reviewDecisionSchema, await parseJsonBody(req));
    const result = await decideDocumentReview(ctx, validDocId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
