import { saarthiOutletsQuerySchema } from "@/server/availability/availability.validation";
import {
  assertSaarthiApiKey,
  getSaarthiPublicOutlets,
} from "@/server/availability/saarthi.service";
import { handleApiError, ok } from "@/server/lib/http";
import { parseWithSchema } from "@/server/lib/validation";

export async function GET(req: Request) {
  try {
    assertSaarthiApiKey(req);
    const url = new URL(req.url);
    const query = parseWithSchema(saarthiOutletsQuerySchema, {
      city: url.searchParams.get("city") || undefined,
      state: url.searchParams.get("state") || undefined,
      fuel: url.searchParams.get("fuel") || undefined,
      page: url.searchParams.get("page") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });
    const result = await getSaarthiPublicOutlets(query);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
