import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getOutletSaarthiStatus } from "@/server/availability/availability.service";
import { handleApiError, ok } from "@/server/lib/http";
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
    const result = await getOutletSaarthiStatus(ctx, outletId);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
