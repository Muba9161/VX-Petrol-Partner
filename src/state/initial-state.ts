import type { AppState } from "./types";

/** Nothing is known until the server says who is signed in. */
export const initialState = (): AppState => ({
  authUser: null,
  organization: null,
  memberships: [],
  entities: [],
  portalStatus: "idle",
  portalError: null,
  outlets: [],
  activeOutlet: "",
  clockedInAt: null,
  toasts: [],
  toastSeq: 0,
});
