import { z } from "zod";
import {
  assertSaarthiApiKey,
  getSaarthiPublicOutletById,
} from "@/server/availability/saarthi.service";
import { handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

const paramsSchema = z.object({
  outletId: z.string().uuid("Invalid outlet ID."),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ outletId: string }> },
) {
  try {
    assertSaarthiApiKey(req);
    const { outletId } = parseWithSchema(paramsSchema, await context.params);
    const outlet = await getSaarthiPublicOutletById(outletId);
    return ok({ outlet });
  } catch (err) {
    return handleApiError(err);
  }
}
