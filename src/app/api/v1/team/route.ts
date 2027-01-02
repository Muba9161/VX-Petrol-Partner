import { requireSession } from "@/server/auth/guards";
import { handleApiError, ok } from "@/server/lib/http";
import { listTeam } from "@/server/team/team.service";

export async function GET(req: Request) {
  try {
    const ctx = await requireSession(req);
    const result = await listTeam(ctx);
    return ok(result);
  } catch (err) {
    return handleApiError(err);
  }
}
