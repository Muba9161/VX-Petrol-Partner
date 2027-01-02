import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { getOutlet, updateOutlet } from "@/server/outlets/outlet.service";
import { updateOutletSchema } from "@/server/outlets/outlet.validation";

const outletIdSchema = z.string().uuid("Invalid outlet ID.");

export async function GET(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = await context.params;
    const validId = parseWithSchema(outletIdSchema, outletId);
    const outlet = await getOutlet(ctx, validId);
    return ok(outlet);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = await context.params;
    const validId = parseWithSchema(outletIdSchema, outletId);
    const body = parseWithSchema(updateOutletSchema, await parseJsonBody(req));
    const updated = await updateOutlet(ctx, validId, body, { ipAddress: getClientIp(req) });
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
