import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { updateOutletEquipment } from "@/server/operations/equipment-tickets.service";
import { updateEquipmentSchema } from "@/server/operations/operations.validation";

const paramsSchema = z.object({
  outletId: z.string().uuid("Invalid outlet ID."),
  equipmentId: z.string().uuid("Invalid equipment ID."),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ outletId: string; equipmentId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId, equipmentId } = parseWithSchema(paramsSchema, await context.params);
    const body = parseWithSchema(updateEquipmentSchema, await parseJsonBody(req));
    const updated = await updateOutletEquipment(ctx, outletId, equipmentId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
