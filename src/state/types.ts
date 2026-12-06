import type {
  Outlet, OutletId, OutletAvailability, AvailabilityLogItem, OutletDocument, TeamMember, Ticket, LeaveRequest,
  ShiftRow, Invoice, Notice, ChecklistItem, AttendanceDay, Toast, FuelId, AvailabilityStatus, Role, TicketStatus, LeaveStatus,
  AuthUser, AuthOrganization, AuthMembership, BusinessEntity,
} from "@/types/domain";

export type PortalLoadStatus = "idle" | "loading" | "ready" | "error";

export interface AppState {
  /** Minutes elapsed since the app loaded. Drives the freshness labels. */
  clock: number;
  authUser: AuthUser | null;
  organization: AuthOrganization | null;
  memberships: AuthMembership[];
  entities: BusinessEntity[];
  portalStatus: PortalLoadStatus;
  portalError: string | null;
  outlets: Outlet[];
  activeOutlet: OutletId;
  visible: Record<OutletId, boolean>;
  availability: Record<OutletId, OutletAvailability>;
  availLog: AvailabilityLogItem[];
  docs: OutletDocument[];
  team: TeamMember[];
  tickets: Ticket[];
  leaves: LeaveRequest[];
  shifts: ShiftRow[];
  invoices: Invoice[];
  notices: Notice[];
  checklist: ChecklistItem[];
  clockedInAt: string | null;
  attendance: AttendanceDay[];
  founding: boolean;
  toasts: Toast[];
  toastSeq: number;
}

export type Action =
  | { type: "tick" }
  | { type: "setOutlet"; id: OutletId }
  | {
      type: "hydrateTenant";
      authUser: AuthUser | null;
      organization: AuthOrganization | null;
      memberships: AuthMembership[];
      entities: BusinessEntity[];
      outlets: Outlet[];
    }
  | { type: "setPortalStatus"; status: PortalLoadStatus; error?: string | null }
  | { type: "addEntity"; entity: BusinessEntity }
  | { type: "clearAuth" }
  | { type: "setFuel"; outletId: OutletId; fuel: FuelId; status: AvailabilityStatus; by: string }
  | { type: "confirmAll"; outletId: OutletId; by: string }
  | { type: "setVisible"; outletId: OutletId; value: boolean }
  | { type: "addOutlet"; outlet: Outlet; docs: OutletDocument[] }
  | {
      type: "updateOutlet";
      id: OutletId;
      patch: Partial<
        Pick<
          Outlet,
          | "businessEntityId"
          | "name"
          | "label"
          | "omcBrand"
          | "address"
          | "city"
          | "state"
          | "pincode"
          | "latitude"
          | "longitude"
          | "hours"
          | "fuels"
          | "open"
          | "saarthiVisibilityEnabled"
        >
      >;
    }
  | { type: "uploadDoc"; id: string; fileName: string }
  | { type: "tickDocs" }
  | { type: "addMember"; member: TeamMember }
  | { type: "setRole"; id: string; role: Role }
  | { type: "removeMember"; id: string }
  | { type: "addTicket"; ticket: Ticket }
  | { type: "setTicket"; id: string; status: TicketStatus }
  | { type: "setLeave"; id: string; status: LeaveStatus }
  | { type: "payInvoice"; id: string }
  | { type: "setFounding"; value: boolean }
  | { type: "readNotice"; id: string }
  | { type: "readAllNotices" }
  | { type: "toggleCheck"; id: string }
  | { type: "resetChecklist" }
  | { type: "clockIn"; time: string }
  | { type: "clockOut"; time: string; day: string; hours: string }
  | { type: "toast"; title: string; note?: string; tone?: "ok" | "bad" }
  | { type: "dismissToast"; id: number };
