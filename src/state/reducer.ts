import type { Action, AppState } from "./types";
import type { FuelEntry, OutletDocument } from "@/types/domain";
import { blankDocuments } from "@/data/documents";
import { FUEL_NAMES } from "@/data/outlets";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function advanceDoc(d: OutletDocument): OutletDocument {
  if (d.status !== "processing") return d;
  const stage = d.stage + 1;
  // Registry-backed records are never approved on OCR alone: stop at the reviewer.
  if (d.needsReviewer && stage >= 3) {
    return { ...d, stage: 3, status: "manual", meta: "Reviewer will verify", note: "A reviewer is checking this record" };
  }
  if (stage >= 4) {
    return { ...d, stage: 4, status: "verified", meta: "Registry matched · reviewer approved", note: undefined };
  }
  return { ...d, stage };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "tick":
      return { ...state, clock: state.clock + 1 };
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
        portalStatus: "idle",
        portalError: null,
      };
    case "hydrateTenant": {
      const nextVisible: Record<string, boolean> = {};
      const nextAvailability = { ...state.availability };
      const existingDocOutletIds = new Set(state.docs.map((d) => d.outletId));
      const addedDocs: OutletDocument[] = [];

      for (const o of action.outlets) {
        nextVisible[o.id] = o.saarthiVisibilityEnabled ?? state.visible[o.id] ?? false;
        if (!nextAvailability[o.id]) {
          const avail: Record<string, FuelEntry> = {};
          o.fuels.forEach((f) => {
            avail[f] = { status: null, age: null, atClock: state.clock };
          });
          nextAvailability[o.id] = avail;
        }
        if (!existingDocOutletIds.has(o.id)) {
          addedDocs.push(...blankDocuments(o.id));
        }
      }

      const activeStillExists = action.outlets.some((o) => o.id === state.activeOutlet);
      return {
        ...state,
        authUser: action.authUser,
        organization: action.organization,
        memberships: action.memberships,
        entities: action.entities,
        outlets: action.outlets,
        activeOutlet: activeStillExists ? state.activeOutlet : (action.outlets[0]?.id ?? ""),
        visible: nextVisible,
        availability: nextAvailability,
        docs: addedDocs.length > 0 ? [...state.docs, ...addedDocs] : state.docs,
        founding: action.organization?.foundingOfferClaimed ?? state.founding,
        portalStatus: "ready",
        portalError: null,
      };
    }
    case "setFuel": {
      const entry: FuelEntry = { status: action.status, age: 0, atClock: state.clock };
      return {
        ...state,
        availability: {
          ...state.availability,
          [action.outletId]: { ...state.availability[action.outletId], [action.fuel]: entry },
        },
        availLog: [
          { id: `a${Date.now()}`, outletId: action.outletId, fuel: action.fuel, text: `${FUEL_NAMES[action.fuel]} set to ${cap(action.status)}`, by: action.by, clock: state.clock },
          ...state.availLog,
        ].slice(0, 30),
      };
    }
    case "confirmAll": {
      const current = state.availability[action.outletId] ?? {};
      const next: typeof current = {};
      for (const [fuel, e] of Object.entries(current) as [keyof typeof current, FuelEntry][]) {
        // Unknown stays unknown.
        next[fuel] = e.status ? { status: e.status, age: 0, atClock: state.clock } : e;
      }
      return {
        ...state,
        availability: { ...state.availability, [action.outletId]: next },
        availLog: [
          { id: `a${Date.now()}`, outletId: action.outletId, fuel: "all" as const, text: "All known fuels confirmed unchanged", by: action.by, clock: state.clock },
          ...state.availLog,
        ].slice(0, 30),
      };
    }
    case "setVisible":
      return { ...state, visible: { ...state.visible, [action.outletId]: action.value } };
    case "addOutlet": {
      const avail: Record<string, FuelEntry> = {};
      action.outlet.fuels.forEach((f) => (avail[f] = { status: null, age: null, atClock: state.clock }));
      return {
        ...state,
        outlets: [...state.outlets, action.outlet],
        visible: { ...state.visible, [action.outlet.id]: false },
        availability: { ...state.availability, [action.outlet.id]: avail },
        docs: [...state.docs, ...action.docs],
        activeOutlet: action.outlet.id,
      };
    }
    case "updateOutlet":
      return {
        ...state,
        outlets: state.outlets.map((o) => (o.id === action.id ? { ...o, ...action.patch } : o)),
      };
    case "uploadDoc":
      return {
        ...state,
        docs: state.docs.map((d) =>
          d.id === action.id
            ? { ...d, status: "processing", stage: 0, meta: `Uploaded · ${action.fileName}`, note: undefined }
            : d,
        ),
      };
    case "tickDocs":
      return { ...state, docs: state.docs.map(advanceDoc) };
    case "addMember":
      return { ...state, team: [...state.team, action.member] };
    case "setRole":
      return { ...state, team: state.team.map((m) => (m.id === action.id ? { ...m, role: action.role } : m)) };
    case "removeMember":
      return { ...state, team: state.team.filter((m) => m.id !== action.id) };
    case "addTicket":
      return { ...state, tickets: [action.ticket, ...state.tickets] };
    case "setTicket":
      return { ...state, tickets: state.tickets.map((t) => (t.id === action.id ? { ...t, status: action.status } : t)) };
    case "setLeave":
      return { ...state, leaves: state.leaves.map((l) => (l.id === action.id ? { ...l, status: action.status } : l)) };
    case "payInvoice":
      return { ...state, invoices: state.invoices.map((i) => (i.id === action.id ? { ...i, status: "Paid" } : i)) };
    case "setFounding":
      return { ...state, founding: action.value };
    case "readNotice":
      return { ...state, notices: state.notices.map((n) => (n.id === action.id ? { ...n, read: true } : n)) };
    case "readAllNotices":
      return { ...state, notices: state.notices.map((n) => ({ ...n, read: true })) };
    case "toggleCheck":
      return { ...state, checklist: state.checklist.map((c) => (c.id === action.id ? { ...c, done: !c.done } : c)) };
    case "resetChecklist":
      return { ...state, checklist: state.checklist.map((c) => ({ ...c, done: false })) };
    case "clockIn":
      return { ...state, clockedInAt: action.time };
    case "clockOut":
      return {
        ...state,
        clockedInAt: null,
        attendance: [
          { day: action.day, in: state.clockedInAt ?? "—", out: action.time, hours: action.hours },
          ...state.attendance,
        ],
      };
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
