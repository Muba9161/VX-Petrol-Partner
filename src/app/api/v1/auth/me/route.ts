import { serializeMePayload } from "@/server/auth/auth.service";
import { requireSession } from "@/server/auth/guards";
import { handleApiError, ok } from "@/server/lib/http";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    return ok(serializeMePayload(ctx));
  } catch (err) {
    return handleApiError(err);
  }
}
