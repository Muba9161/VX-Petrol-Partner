import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { confirmDocumentUpload } from "@/server/documents/document.service";
import { confirmUploadSchema } from "@/server/documents/document.validation";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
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
    const body = parseWithSchema(confirmUploadSchema, await parseJsonBody(req));
    const result = await confirmDocumentUpload(ctx, outletId, docId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
