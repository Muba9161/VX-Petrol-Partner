import { requireSession } from "@/server/auth/guards";
import { createEntity, listEntities } from "@/server/entities/entity.service";
import { createEntitySchema } from "@/server/entities/entity.validation";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    const entities = await listEntities(ctx);
    return ok(entities);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSession(req);
    const body = parseWithSchema(createEntitySchema, await parseJsonBody(req));
    const entity = await createEntity(ctx, body, { ipAddress: getClientIp(req) });
    return ok(entity, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
