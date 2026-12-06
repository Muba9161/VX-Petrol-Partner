import { requireSession } from "@/server/auth/guards";
import { createCheckoutOrRenew } from "@/server/billing/billing.service";
import { checkoutSchema } from "@/server/billing/billing.validation";
import { getClientIp, handleApiError, ok, parseOptionalJsonBody } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function POST(req: Request) {
  try {
    const ctx = await requireSession(req);
    const body = parseWithSchema(checkoutSchema, await parseOptionalJsonBody(req));
    const result = await createCheckoutOrRenew(ctx, body, {
      ipAddress: getClientIp(req),
    });
    return ok(result, result.reused ? 200 : 201);
  } catch (err) {
    return handleApiError(err);
  }
}
