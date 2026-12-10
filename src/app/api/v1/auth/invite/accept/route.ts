import { attachSessionCookie } from "@/server/auth/cookies";
import {
  acceptStaffInvite,
  getInvitePreview,
  serializeMePayload,
} from "@/server/auth/auth.service";
import { inviteAcceptSchema } from "@/server/auth/auth.validation";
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

    const res = ok(serializeMePayload(result.context));
    attachSessionCookie(res, result.token);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
