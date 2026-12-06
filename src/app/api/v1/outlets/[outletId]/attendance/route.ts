import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { listOutletAttendance } from "@/server/operations/shifts-attendance.service";

const outletIdSchema = z.string().uuid("Invalid outlet ID.");

export async function GET(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = await context.params;
    const validOutletId = parseWithSchema(outletIdSchema, outletId);
    const data = await listOutletAttendance(ctx, validOutletId);
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}
