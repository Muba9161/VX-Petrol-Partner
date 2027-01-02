import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { saveChecklistSchema } from "@/server/operations/operations.validation";
import {
  getTodayChecklist,
  saveTodayChecklist,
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
    const checklist = await getTodayChecklist(ctx, validOutletId);
    return ok(checklist);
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
    const body = parseWithSchema(saveChecklistSchema, await parseJsonBody(req));
    const saved = await saveTodayChecklist(ctx, validOutletId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(saved);
  } catch (err) {
    return handleApiError(err);
  }
}
