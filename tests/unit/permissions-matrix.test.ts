import { describe, expect, it } from "vitest";
import type { MembershipRole } from "@/db/schema/enums";
import type { AuthContext } from "@/server/auth/auth.types";
import {
  assertOutletPermission,
  getInvitableRolesForCaller,
  requireOrgPermission,
  roleHasPermission,
} from "@/server/auth/permissions";
import { ForbiddenError, NotFoundError } from "@/server/lib/http";

function ctxForRole(role: MembershipRole, outletId: string | null = null): AuthContext {
  return {
    user: {
      id: "user-1",
      name: "Test User",
      email: "user@example.in",
      mobile: "+919811011223",
      systemRole: "USER",
      emailVerifiedAt: null,
      mobileVerifiedAt: null,
      status: "active",
    },
    sessionJti: "jti-1",
    organization: {
      id: "org-1",
      ownerUserId: "owner-1",
      name: "Org One",
      status: "active",
      foundingOfferClaimed: false,
    },
    memberships: [
      {
        id: "mem-1",
        organizationId: "org-1",
        userId: "user-1",
        outletId,
        role,
        status: "active",
      },
    ],
  };
}

const OUTLET_1 = { id: "outlet-1", organizationId: "org-1" };
const OUTLET_2 = { id: "outlet-2", organizationId: "org-1" };
const OTHER_TENANT_OUTLET = { id: "outlet-x", organizationId: "org-2" };

describe("7-Role RBAC Permissions Matrix", () => {
  it("grants Owner full organization and outlet permissions", () => {
    const owner = ctxForRole("Owner", null);
    expect(roleHasPermission("Owner", "org:manage")).toBe(true);
    expect(roleHasPermission("Owner", "billing:manage")).toBe(true);
    expect(() => requireOrgPermission(owner, "org:manage")).not.toThrow();
    expect(() => assertOutletPermission(owner, OUTLET_1, "documents:upload")).not.toThrow();
    expect(() => assertOutletPermission(owner, OTHER_TENANT_OUTLET, "outlets:read")).toThrow(
      NotFoundError,
    );
    expect(getInvitableRolesForCaller(owner)).toEqual([
      "General manager",
      "Outlet manager",
      "Supervisor",
      "Fuel attendant",
      "HR",
      "Accountant",
    ]);
  });

  it("blocks General manager from org ownership & billing management", () => {
    const gm = ctxForRole("General manager", null);
    expect(() => requireOrgPermission(gm, "entities:write")).not.toThrow();
    expect(() => requireOrgPermission(gm, "org:manage")).toThrow(ForbiddenError);
    expect(() => requireOrgPermission(gm, "billing:manage")).toThrow(ForbiddenError);
    expect(getInvitableRolesForCaller(gm)).not.toContain("General manager");
  });

  it("isolates Outlet manager to assigned outlet and blocks billing", () => {
    const om = ctxForRole("Outlet manager", "outlet-1");
    expect(() => assertOutletPermission(om, OUTLET_1, "documents:read")).not.toThrow();
    expect(() => assertOutletPermission(om, OUTLET_1, "documents:upload")).not.toThrow();
    expect(() => assertOutletPermission(om, OUTLET_1, "leave:review")).not.toThrow();
    expect(() => assertOutletPermission(om, OUTLET_2, "outlets:read")).toThrow(ForbiddenError);
    expect(() => requireOrgPermission(om, "billing:read")).toThrow(ForbiddenError);
    expect(getInvitableRolesForCaller(om)).toEqual(["Supervisor", "Fuel attendant"]);
  });

  it("blocks Supervisor from compliance documents, billing, team, and leave approval", () => {
    const sup = ctxForRole("Supervisor", "outlet-1");
    expect(() => assertOutletPermission(sup, OUTLET_1, "tickets:update")).not.toThrow();
    expect(() => assertOutletPermission(sup, OUTLET_1, "availability:update")).not.toThrow();
    expect(() => assertOutletPermission(sup, OUTLET_1, "documents:read")).toThrow(ForbiddenError);
    expect(() => assertOutletPermission(sup, OUTLET_1, "leave:review")).toThrow(ForbiddenError);
    expect(() => requireOrgPermission(sup, "team:invite")).toThrow(ForbiddenError);
    expect(() => requireOrgPermission(sup, "billing:read")).toThrow(ForbiddenError);
  });

  it("restricts Fuel attendant to assigned outlet availability, checklists, self-attendance, leave request, and ticket reporting", () => {
    const att = ctxForRole("Fuel attendant", "outlet-1");
    expect(() => assertOutletPermission(att, OUTLET_1, "availability:update")).not.toThrow();
    expect(() => assertOutletPermission(att, OUTLET_1, "checklists:submit")).not.toThrow();
    expect(() => assertOutletPermission(att, OUTLET_1, "attendance:self")).not.toThrow();
    expect(() => assertOutletPermission(att, OUTLET_1, "leave:request_self")).not.toThrow();
    expect(() => assertOutletPermission(att, OUTLET_1, "tickets:create")).not.toThrow();

    // Strictly 403 on documents, team, billing, ticket updates, and unassigned outlets
    expect(() => assertOutletPermission(att, OUTLET_1, "documents:read")).toThrow(ForbiddenError);
    expect(() => assertOutletPermission(att, OUTLET_1, "documents:upload")).toThrow(ForbiddenError);
    expect(() => assertOutletPermission(att, OUTLET_1, "tickets:update")).toThrow(ForbiddenError);
    expect(() => assertOutletPermission(att, OUTLET_2, "availability:update")).toThrow(
      ForbiddenError,
    );
    expect(() => requireOrgPermission(att, "team:read")).toThrow(ForbiddenError);
    expect(() => requireOrgPermission(att, "billing:read")).toThrow(ForbiddenError);
  });

  it("restricts HR from compliance documents, billing, and forecourt availability", () => {
    const hr = ctxForRole("HR", null);
    expect(() => requireOrgPermission(hr, "team:invite")).not.toThrow();
    expect(() => assertOutletPermission(hr, OUTLET_1, "leave:review")).not.toThrow();
    expect(() => assertOutletPermission(hr, OUTLET_1, "documents:read")).toThrow(ForbiddenError);
    expect(() => assertOutletPermission(hr, OUTLET_1, "availability:update")).toThrow(
      ForbiddenError,
    );
    expect(() => requireOrgPermission(hr, "billing:read")).toThrow(ForbiddenError);
  });

  it("restricts Accountant to billing and read-only entity/outlet summary", () => {
    const acc = ctxForRole("Accountant", null);
    expect(() => requireOrgPermission(acc, "billing:read")).not.toThrow();
    expect(() => requireOrgPermission(acc, "entities:read")).not.toThrow();
    expect(() => assertOutletPermission(acc, OUTLET_1, "outlets:read")).not.toThrow();
    expect(() => requireOrgPermission(acc, "team:manage")).toThrow(ForbiddenError);
    expect(() => assertOutletPermission(acc, OUTLET_1, "availability:update")).toThrow(
      ForbiddenError,
    );
    expect(() => assertOutletPermission(acc, OUTLET_1, "documents:read")).toThrow(ForbiddenError);
  });
});
