import { requireSession } from "@/server/auth/guards";
import { voidInvoice } from "@/server/billing/billing.service";
import { invoiceIdParamSchema } from "@/server/billing/billing.validation";
import { getClientIp, handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function POST(
  req: Request,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { invoiceId } = await context.params;
    const validId = parseWithSchema(invoiceIdParamSchema, invoiceId);
    const result = await voidInvoice(ctx, validId, {
      ipAddress: getClientIp(req),
    });
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
