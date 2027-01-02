import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { decideLeaveSchema } from "@/server/operations/operations.validation";
import { decideOutletLeave } from "@/server/operations/shifts-attendance.service";

const paramsSchema = z.object({
  outletId: z.string().uuid("Invalid outlet ID."),
  leaveId: z.string().uuid("Invalid leave request ID."),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ outletId: string; leaveId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId, leaveId } = parseWithSchema(paramsSchema, await context.params);
    const body = parseWithSchema(decideLeaveSchema, await parseJsonBody(req));
    const updated = await decideOutletLeave(ctx, outletId, leaveId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
