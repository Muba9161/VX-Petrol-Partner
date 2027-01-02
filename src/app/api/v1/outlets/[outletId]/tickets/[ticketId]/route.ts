import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { updateOutletTicket } from "@/server/operations/equipment-tickets.service";
import { updateTicketSchema } from "@/server/operations/operations.validation";

const paramsSchema = z.object({
  outletId: z.string().uuid("Invalid outlet ID."),
  ticketId: z.string().uuid("Invalid ticket ID."),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ outletId: string; ticketId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { outletId, ticketId } = parseWithSchema(paramsSchema, await context.params);
    const body = parseWithSchema(updateTicketSchema, await parseJsonBody(req));
    const updated = await updateOutletTicket(ctx, outletId, ticketId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
