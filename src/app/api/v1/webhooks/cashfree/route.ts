import { processCashfreeWebhook } from "@/server/billing/billing.service";
import { getClientIp, handleApiError, ok } from "@/server/lib/http";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const result = await processCashfreeWebhook({
      rawBody,
      headers: req.headers,
      ipAddress: getClientIp(req),
    });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
