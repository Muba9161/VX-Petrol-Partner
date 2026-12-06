import { z } from "zod";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { updateTeamMembership } from "@/server/team/team.service";
import { updateMembershipSchema } from "@/server/team/team.validation";

const membershipIdSchema = z.string().uuid("Invalid membership ID.");

export async function PATCH(
  req: Request,
  context: { params: Promise<{ membershipId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { membershipId } = await context.params;
    const validId = parseWithSchema(membershipIdSchema, membershipId);
    const body = parseWithSchema(updateMembershipSchema, await parseJsonBody(req));
    const updated = await updateTeamMembership(ctx, validId, body, {
      ipAddress: getClientIp(req),
    });
    return ok(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
