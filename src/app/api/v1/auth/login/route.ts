import { loginWithPassword } from "@/server/auth/auth.service";
import { loginSchema } from "@/server/auth/auth.validation";
import { respondWithSession } from "@/server/auth/session-response";
import { getClientIp, handleApiError, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function POST(req: Request) {
  try {
    const body = parseWithSchema(loginSchema, await parseJsonBody(req));
    const result = await loginWithPassword(body, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: getClientIp(req),
    });

    return respondWithSession(req, result);
  } catch (err) {
    return handleApiError(err);
  }
}
