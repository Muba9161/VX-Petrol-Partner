import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getOutletDocumentDetail } from "@/server/documents/document.service";
import { handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

const paramsSchema = z.object({
  outletId: z.string().uuid("Invalid outlet ID."),
  docId: z.string().uuid("Invalid document ID."),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ outletId: string; docId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const rawParams = await context.params;
    const { outletId, docId } = parseWithSchema(paramsSchema, rawParams);
    const detail = await getOutletDocumentDetail(ctx, outletId, docId);
    return ok(detail);
  } catch (err) {
    return handleApiError(err);
  }
}
