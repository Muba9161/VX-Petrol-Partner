import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { createOutlet, listOutlets } from "@/server/outlets/outlet.service";
import { createOutletSchema } from "@/server/outlets/outlet.validation";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    const rows = await listOutlets(ctx);
    return ok(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSession(req);
    const body = parseWithSchema(createOutletSchema, await parseJsonBody(req));
    const created = await createOutlet(ctx, body, { ipAddress: getClientIp(req) });
    return ok(created, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
