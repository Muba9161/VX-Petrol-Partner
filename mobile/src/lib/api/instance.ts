import { createApiClient } from "./client";

let sessionToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

/** The signed-in session token. Held in memory only; persistence lives in the auth feature. */
export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

/** The one API client the whole app shares. */
export const api = createApiClient({
  getToken: () => sessionToken,
  onUnauthorized: () => unauthorizedHandler?.(),
});
