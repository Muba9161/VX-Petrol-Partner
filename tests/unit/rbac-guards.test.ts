import { describe, expect, it } from "vitest";
import type { AuthContext } from "@/server/auth/auth.types";
import {
  assertOutletAccess,
  getPermittedOutletIds,
  OUTLET_ADMIN_ROLES,
  requireOrgContext,
  requireOrgRole,
  requireSystemRole,
} from "@/server/auth/guards";
import { ForbiddenError, NotFoundError } from "@/server/lib/http";

function makeCtx(overrides?: Partial<AuthContext>): AuthContext {
  return {
    user: {
      id: "user-a",
      name: "Arjun R.",
      email: "arjun@example.in",
      mobile: "+919811011223",
      systemRole: "USER",
      emailVerifiedAt: null,
      mobileVerifiedAt: null,
      status: "active",
    },
    sessionJti: "jti-1",
    organization: {
      id: "org-a",
      ownerUserId: "user-a",
      name: "Arjun Fuels",
      status: "active",
      foundingOfferClaimed: false,
    },
    memberships: [
      {
        id: "mem-1",
        organizationId: "org-a",
        userId: "user-a",
        outletId: null,
        role: "Owner",
        status: "active",
      },
    ],
    ...overrides,
  };
}

describe("RBAC and tenant isolation guards", () => {
  it("gates system roles strictly to VORLDX_ADMIN and COMPLIANCE_REVIEWER", () => {
    const regular = makeCtx();
    expect(() => requireSystemRole(regular, ["VORLDX_ADMIN", "COMPLIANCE_REVIEWER"])).toThrow(
      ForbiddenError,
    );

    const admin = makeCtx({ user: { ...regular.user, systemRole: "VORLDX_ADMIN" } });
    expect(() => requireSystemRole(admin, ["VORLDX_ADMIN", "COMPLIANCE_REVIEWER"])).not.toThrow();

    const reviewer = makeCtx({ user: { ...regular.user, systemRole: "COMPLIANCE_REVIEWER" } });
    expect(() =>
      requireSystemRole(reviewer, ["VORLDX_ADMIN", "COMPLIANCE_REVIEWER"]),
    ).not.toThrow();
  });

  it("blocks access when organization is missing or suspended", () => {
    const noOrg = makeCtx({ organization: null });
    expect(() => requireOrgContext(noOrg)).toThrow(ForbiddenError);

    const suspendedOrg = makeCtx({
      organization: { ...makeCtx().organization!, status: "suspended" },
    });
    expect(() => requireOrgContext(suspendedOrg)).toThrow(ForbiddenError);
  });

  it("rejects cross-tenant outlet access with NotFoundError (404)", () => {
    const tenantA = makeCtx();
    expect(() =>
      assertOutletAccess(tenantA, { id: "outlet-b1", organizationId: "org-b" }),
    ).toThrow(NotFoundError);
    expect(() => assertOutletAccess(tenantA, null)).toThrow(NotFoundError);
  });

  it("scopes outlet-specific staff to their assigned outlet and permitted actions", () => {
    const attendant = makeCtx({
      memberships: [
        {
          id: "mem-att",
          organizationId: "org-a",
          userId: "user-a",
          outletId: "outlet-a1",
          role: "Fuel attendant",
          status: "active",
        },
      ],
    });

    expect(getPermittedOutletIds(attendant)).toEqual(["outlet-a1"]);

    // Allowed to view assigned outlet
    expect(() =>
      assertOutletAccess(attendant, { id: "outlet-a1", organizationId: "org-a" }),
    ).not.toThrow();

    // Forbidden on sibling outlet in same org
    expect(() =>
      assertOutletAccess(attendant, { id: "outlet-a2", organizationId: "org-a" }),
    ).toThrow(ForbiddenError);

    // Forbidden to edit/manage even their assigned outlet
    expect(() =>
      assertOutletAccess(
        attendant,
        { id: "outlet-a1", organizationId: "org-a" },
        Array.from(OUTLET_ADMIN_ROLES),
      ),
    ).toThrow(ForbiddenError);

    // Org-wide General manager can manage any outlet in org-a
    const gm = makeCtx({
      memberships: [
        {
          id: "mem-gm",
          organizationId: "org-a",
          userId: "user-a",
          outletId: null,
          role: "General manager",
          status: "active",
        },
      ],
    });
    expect(getPermittedOutletIds(gm)).toBeNull();
    expect(() => requireOrgRole(gm, ["Owner", "General manager"])).not.toThrow();
    expect(() =>
      assertOutletAccess(
        gm,
        { id: "outlet-a2", organizationId: "org-a" },
        Array.from(OUTLET_ADMIN_ROLES),
      ),
    ).not.toThrow();
  });
});
