import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseOptionalJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { clockInSchema } from "@/server/operations/operations.validation";
import { clockIn } from "@/server/operations/shifts-attendance.service";

const outletIdSchema = z.string().uuid("Invalid outlet ID.");

export async function POST(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = await context.params;
    const validOutletId = parseWithSchema(outletIdSchema, outletId);
    const body = parseWithSchema(clockInSchema, await parseOptionalJsonBody(req));
    const created = await clockIn(ctx, validOutletId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(created, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
