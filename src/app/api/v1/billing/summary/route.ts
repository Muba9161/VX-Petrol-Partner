import { requireSession } from "@/server/auth/guards";
import { getBillingSummary } from "@/server/billing/billing.service";
import { handleApiError, ok } from "@/server/lib/http";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    const summary = await getBillingSummary(ctx);
    return ok(summary);
  } catch (err) {
    return handleApiError(err);
  }
}
