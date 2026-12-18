import { extractCookieFromRequest } from "./cookies";

const BEARER_PREFIX = /^Bearer\s+(\S+)$/i;

/** Reads `Authorization: Bearer <token>`; null when the header is absent or malformed. */
export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  return BEARER_PREFIX.exec(header.trim())?.[1] ?? null;
}

/** Mobile clients send a Bearer token; the web app keeps using the session cookie. */
export function extractSessionToken(req: Request): string | null {
  return extractBearerToken(req) ?? extractCookieFromRequest(req);
}

/** Mobile clients opt in with `X-Client: mobile` and receive the token in the body, not a cookie. */
export function isMobileClient(req: Request): boolean {
  return req.headers.get("x-client")?.trim().toLowerCase() === "mobile";
}
