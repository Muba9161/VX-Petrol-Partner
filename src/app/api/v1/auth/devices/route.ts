import { deviceRegisterSchema } from "@/server/auth/auth.validation";
import { listDevices, registerDevice } from "@/server/auth/device.service";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok, parseJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    return ok(await listDevices(ctx));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireSession(req);
    const body = parseWithSchema(deviceRegisterSchema, await parseJsonBody(req));
    const result = await registerDevice(ctx, body, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: getClientIp(req),
    });
    return ok(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
