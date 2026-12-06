import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { listOutletDocuments } from "@/server/documents/document.service";
import { handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

const outletIdSchema = z.string().uuid("Invalid outlet ID.");

export async function GET(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = await context.params;
    const validOutletId = parseWithSchema(outletIdSchema, outletId);
    const docs = await listOutletDocuments(ctx, validOutletId);
    return ok(docs);
  } catch (err) {
    return handleApiError(err);
  }
}
