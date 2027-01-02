import { listAdminOrganizations } from "@/server/admin/admin.service";
import { adminDirectoryQuerySchema } from "@/server/admin/admin.validation";
import { requireSession } from "@/server/auth/guards";
import { handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    const url = new URL(req.url);
    const query = parseWithSchema(adminDirectoryQuerySchema, {
      q: url.searchParams.get("q") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });
    const result = await listAdminOrganizations(ctx, query);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
