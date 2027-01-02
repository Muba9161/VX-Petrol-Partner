import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { createDocumentUploadUrl } from "@/server/documents/document.service";
import { requestUploadUrlSchema } from "@/server/documents/document.validation";
import { handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

const paramsSchema = z.object({
  outletId: z.string().uuid("Invalid outlet ID."),
  docId: z.string().uuid("Invalid document ID."),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ outletId: string; docId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId, docId } = parseWithSchema(paramsSchema, await context.params);
    const body = parseWithSchema(requestUploadUrlSchema, await parseJsonBody(req));
    const result = await createDocumentUploadUrl(ctx, outletId, docId, body);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
