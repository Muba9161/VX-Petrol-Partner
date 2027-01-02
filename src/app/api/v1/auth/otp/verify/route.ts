import { verifyOtpAndAct } from "@/server/auth/auth.service";
import { otpVerifySchema } from "@/server/auth/auth.validation";
import { respondWithSession } from "@/server/auth/session-response";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function POST(req: Request) {
  try {
    const body = parseWithSchema(otpVerifySchema, await parseJsonBody(req));
    const outcome = await verifyOtpAndAct(body, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: getClientIp(req),
    });

    if (outcome.purpose === "password_reset") {
      return ok({ reset: true, message: "Password updated. Sign in with your new password." });
    }

    return respondWithSession(req, outcome.session);
  } catch (err) {
    return handleApiError(err);
  }
}
