import { requestOtp } from "@/server/auth/auth.service";
import { otpRequestSchema } from "@/server/auth/auth.validation";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function POST(req: Request) {
  try {
    const body = parseWithSchema(otpRequestSchema, await parseJsonBody(req));
    const result = await requestOtp(body, { ipAddress: getClientIp(req) });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
