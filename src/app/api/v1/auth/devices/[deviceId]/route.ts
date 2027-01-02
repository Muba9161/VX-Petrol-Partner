import { deviceIdSchema } from "@/server/auth/auth.validation";
import { removeDevice } from "@/server/auth/device.service";
import { requireSession } from "@/server/auth/guards";
import { getClientIp, handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ deviceId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const deviceId = parseWithSchema(deviceIdSchema, (await params).deviceId);
    await removeDevice(ctx, deviceId, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: getClientIp(req),
    });
    return ok({ revoked: true });
  } catch (err) {
    return handleApiError(err);
  }
}
