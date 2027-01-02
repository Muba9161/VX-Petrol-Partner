import { NextResponse } from "next/server";
import { requireSession } from "@/server/auth/guards";
import { getInvoiceReceiptHtml } from "@/server/billing/billing.service";
import { invoiceIdParamSchema } from "@/server/billing/billing.validation";
import { handleApiError } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function GET(
  req: Request,
  context: { params: Promise<{ invoiceId: string }> },
) {
  try {
    const ctx = await requireSession(req);
    const { invoiceId } = await context.params;
    const validId = parseWithSchema(invoiceIdParamSchema, invoiceId);
    const { filename, html } = await getInvoiceReceiptHtml(ctx, validId);
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
