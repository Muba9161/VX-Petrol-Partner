import { requireSession } from "@/server/auth/guards";
import { listAdminReviewQueue } from "@/server/documents/document.service";
import { adminReviewListQuerySchema } from "@/server/documents/document.validation";
import { handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    const url = new URL(req.url);
    const query = parseWithSchema(adminReviewListQuerySchema, {
      q: url.searchParams.get("q") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });
    const result = await listAdminReviewQueue(ctx, query);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
