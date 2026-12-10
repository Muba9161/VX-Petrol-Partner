import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import {
  getOutletAvailability,
  updateOutletAvailability,
} from "@/server/availability/availability.service";
import { availabilityUpdateSchema } from "@/server/availability/availability.validation";
import { handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

const paramsSchema = z.object({
  outletId: z.string().uuid("Invalid outlet ID."),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = parseWithSchema(paramsSchema, await context.params);
    const result = await getOutletAvailability(ctx, outletId);
    return ok(result);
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
    const { outletId } = parseWithSchema(paramsSchema, await context.params);
    const body = parseWithSchema(availabilityUpdateSchema, await parseJsonBody(req));
    const result = await updateOutletAvailability(ctx, outletId, body);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
