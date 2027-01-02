import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { createShiftSchema } from "@/server/operations/operations.validation";
import {
  createOutletShift,
  listOutletShifts,
} from "@/server/operations/shifts-attendance.service";

const outletIdSchema = z.string().uuid("Invalid outlet ID.");

export async function GET(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = await context.params;
    const validOutletId = parseWithSchema(outletIdSchema, outletId);
    const rows = await listOutletShifts(ctx, validOutletId);
    return ok(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = await context.params;
    const validOutletId = parseWithSchema(outletIdSchema, outletId);
    const body = parseWithSchema(createShiftSchema, await parseJsonBody(req));
    const created = await createOutletShift(ctx, validOutletId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(created, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
