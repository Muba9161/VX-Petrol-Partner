import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { updateEntity } from "@/server/entities/entity.service";
import { updateEntitySchema } from "@/server/entities/entity.validation";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

const entityIdSchema = z.string().uuid("Invalid business entity ID.");

export async function PATCH(
  req: Request,
  context: { params: Promise<{ entityId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { entityId } = await context.params;
    const validId = parseWithSchema(entityIdSchema, entityId);
    const body = parseWithSchema(updateEntitySchema, await parseJsonBody(req));
    const updated = await updateEntity(ctx, validId, body, { ipAddress: getClientIp(req) });
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
