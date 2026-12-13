import { clearSessionCookie } from "@/server/auth/cookies";
import { logoutSession } from "@/server/auth/auth.service";
import { resolveAuthContextFromToken } from "@/server/auth/guards";
import { extractSessionToken } from "@/server/auth/request-token";
import { handleApiError, ok } from "@/server/lib/http";

export async function POST(req: Request) {
  try {
    const token = extractSessionToken(req);
    const ctx = await resolveAuthContextFromToken(token);
    if (ctx) {
      await logoutSession(ctx.sessionJti, ctx.user.id);
    }
    const res = ok({ loggedOut: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
