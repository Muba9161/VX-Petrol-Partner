import type { Action, AppState } from "./types";

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "setOutlet":
      return { ...state, activeOutlet: action.id };
    case "setPortalStatus":
      return {
        ...state,
        portalStatus: action.status,
        portalError: action.error ?? null,
      };
    case "addEntity":
      return { ...state, entities: [...state.entities, action.entity] };
    case "clearAuth":
      return {
        ...state,
        authUser: null,
        organization: null,
        memberships: [],
        entities: [],
        outlets: [],
        activeOutlet: "",
        clockedInAt: null,
        portalStatus: "idle",
        portalError: null,
      };
    case "hydrateTenant": {
      const activeStillExists = action.outlets.some((o) => o.id === state.activeOutlet);
      return {
        ...state,
        authUser: action.authUser,
        organization: action.organization,
        memberships: action.memberships,
        entities: action.entities,
        outlets: action.outlets,
        activeOutlet: activeStillExists ? state.activeOutlet : (action.outlets[0]?.id ?? ""),
        portalStatus: "ready",
        portalError: null,
      };
    }
    case "addOutlet":
      return { ...state, outlets: [...state.outlets, action.outlet], activeOutlet: action.outlet.id };
    case "updateOutlet":
      return {
        ...state,
        outlets: state.outlets.map((o) => (o.id === action.id ? { ...o, ...action.patch } : o)),
      };
    case "setClockedIn":
      return { ...state, clockedInAt: action.at };
    case "toast":
      return {
        ...state,
        toastSeq: state.toastSeq + 1,
        toasts: [...state.toasts, { id: state.toastSeq + 1, title: action.title, note: action.note, tone: action.tone }].slice(-3),
      };
    case "dismissToast":
      return { ...state, toasts: state.toasts.filter((t) => t.id !== action.id) };
    default:
      return state;
  }
}
