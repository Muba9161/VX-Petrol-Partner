import type { AppState } from "./types";
import { OUTLETS } from "@/data/outlets";
import { seedDocuments } from "@/data/documents";
import { TEAM, TICKETS, LEAVES, SHIFTS, INVOICES, NOTICES, CHECKLIST, ATTENDANCE } from "@/data/team";

export function initialState(): AppState {
  return {
    clock: 0,
    authUser: null,
    organization: null,
    memberships: [],
    entities: [],
    portalStatus: "idle",
    portalError: null,
    outlets: OUTLETS,
    activeOutlet: "highway",
    visible: { highway: true, city: true },
    availability: {
      highway: { petrol: { status: "available", age: 4, atClock: 0 }, diesel: { status: "limited", age: 26, atClock: 0 } },
      city: {
        petrol: { status: "available", age: 2, atClock: 0 },
        diesel: { status: null, age: null, atClock: 0 },
        cng: { status: "unavailable", age: 74, atClock: 0 },
      },
    },
    availLog: [
      { id: "a1", outletId: "highway", fuel: "diesel", text: "Diesel set to Limited", by: "Suresh P.", clock: -26 },
      { id: "a2", outletId: "highway", fuel: "petrol", text: "Petrol set to Available", by: "Ravi K.", clock: -4 },
      { id: "a3", outletId: "city", fuel: "cng", text: "CNG set to Unavailable", by: "Farhan A.", clock: -74 },
      { id: "a4", outletId: "city", fuel: "petrol", text: "Petrol set to Available", by: "Vikram J.", clock: -2 },
    ],
    docs: seedDocuments(),
    team: TEAM,
    tickets: TICKETS,
    leaves: LEAVES,
    shifts: SHIFTS,
    invoices: INVOICES,
    notices: NOTICES,
    checklist: CHECKLIST,
    clockedInAt: "1:58 pm",
    attendance: ATTENDANCE,
    founding: true,
    toasts: [],
    toastSeq: 0,
  };
}
