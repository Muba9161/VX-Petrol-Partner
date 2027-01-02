import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";
import { inviteStaffMember } from "@/server/team/team.service";
import { inviteStaffSchema } from "@/server/team/team.validation";

export async function POST(req: Request) {
  try {
    const ctx = await requireSession(req);
    const body = parseWithSchema(inviteStaffSchema, await parseJsonBody(req));
    const result = await inviteStaffMember(ctx, body, { ipAddress: getClientIp(req) });
    return ok(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
