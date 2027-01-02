import type {
  AuthMembership, AuthOrganization, AuthUser, BusinessEntity, Outlet, OutletId, Toast,
} from "@/types/domain";

export type PortalLoadStatus = "idle" | "loading" | "ready" | "error";

/** Who is signed in and which outlet is open. Everything else is read from the server by its own screen. */
export interface AppState {
  authUser: AuthUser | null;
  organization: AuthOrganization | null;
  memberships: AuthMembership[];
  entities: BusinessEntity[];
  portalStatus: PortalLoadStatus;
  portalError: string | null;
  outlets: Outlet[];
  activeOutlet: OutletId;
  /** When this person clocked in at the open outlet, or null while off shift. */
  clockedInAt: string | null;
  toasts: Toast[];
  toastSeq: number;
}

export type Action =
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
  | { type: "addOutlet"; outlet: Outlet }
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
  | { type: "setClockedIn"; at: string | null }
  | { type: "toast"; title: string; note?: string; tone?: "ok" | "bad" }
  | { type: "dismissToast"; id: number };
