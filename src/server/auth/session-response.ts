import type { NextResponse } from "next/server";
import { ok } from "@/server/lib/http";
import { serializeMePayload } from "./auth.service";
import type { AuthSessionResult } from "./auth.types";
import { attachSessionCookie } from "./cookies";
import { isMobileClient } from "./request-token";

/**
 * Answers a successful sign-in. Web clients get the HTTP-only cookie; mobile clients
 * (`X-Client: mobile`) get the same token in the body because native apps keep it in secure storage.
 */
export function respondWithSession(
  req: Request,
  session: AuthSessionResult,
  status = 200,
): NextResponse {
  const payload = serializeMePayload(session.context);
  if (isMobileClient(req)) {
    return ok({ ...payload, sessionToken: session.token }, status);
  }
  const res = ok(payload, status);
  attachSessionCookie(res, session.token);
  return res;
}
