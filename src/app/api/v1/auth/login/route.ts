import { attachSessionCookie } from "@/server/auth/cookies";
import { loginWithPassword, serializeMePayload } from "@/server/auth/auth.service";
import { loginSchema } from "@/server/auth/auth.validation";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function POST(req: Request) {
  try {
    const body = parseWithSchema(loginSchema, await parseJsonBody(req));
    const result = await loginWithPassword(body, {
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
