import {
  acceptStaffInvite,
  getInvitePreview,
} from "@/server/auth/auth.service";
import { inviteAcceptSchema } from "@/server/auth/auth.validation";
import { respondWithSession } from "@/server/auth/session-response";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const token = url.searchParams.get("token")?.trim() ?? "";
    const preview = await getInvitePreview(token);
    return ok(preview);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const body = parseWithSchema(inviteAcceptSchema, await parseJsonBody(req));
    const result = await acceptStaffInvite(body, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: getClientIp(req),
    });

    return respondWithSession(req, result);
  } catch (err) {
    return handleApiError(err);
  }
}
