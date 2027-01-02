import { registerOwner } from "@/server/auth/auth.service";
import { registerSchema } from "@/server/auth/auth.validation";
import { respondWithSession } from "@/server/auth/session-response";
import { getClientIp, handleApiError, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function POST(req: Request) {
  try {
    const body = parseWithSchema(registerSchema, await parseJsonBody(req));
    const result = await registerOwner(body, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: getClientIp(req),
    });

    return respondWithSession(req, result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
