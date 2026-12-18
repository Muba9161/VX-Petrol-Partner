import { deviceLoginSchema } from "@/server/auth/auth.validation";
import { loginWithDevice } from "@/server/auth/device.service";
import { respondWithSession } from "@/server/auth/session-response";
import { getClientIp, handleApiError, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function POST(req: Request) {
  try {
    const body = parseWithSchema(deviceLoginSchema, await parseJsonBody(req));
    const session = await loginWithDevice(body, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: getClientIp(req),
    });
    return respondWithSession(req, session);
  } catch (err) {
    return handleApiError(err);
  }
}
