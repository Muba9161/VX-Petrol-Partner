import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import {
  createOutletEquipment,
  listOutletEquipment,
} from "@/server/operations/equipment-tickets.service";
import { createEquipmentSchema } from "@/server/operations/operations.validation";

const outletIdSchema = z.string().uuid("Invalid outlet ID.");

export async function GET(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId } = await context.params;
    const validOutletId = parseWithSchema(outletIdSchema, outletId);
    const rows = await listOutletEquipment(ctx, validOutletId);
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
    const body = parseWithSchema(createEquipmentSchema, await parseJsonBody(req));
    const created = await createOutletEquipment(ctx, validOutletId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(created, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
