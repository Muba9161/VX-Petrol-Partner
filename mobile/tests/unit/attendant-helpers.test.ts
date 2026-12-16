import { readFileSync } from "node:fs";
import path from "node:path";
import { can, ROLE_PERMISSIONS, type MobilePermission } from "@/features/auth/permissions";
import { MEMBERSHIP_ROLES, type MembershipRole } from "@/features/auth/roles";
import { canClockIn, canUseChecklist } from "@/features/auth/screen-access";
import type { Session } from "@/features/auth/types";
import { addDays, formatIsoDate, freshnessShort, todayIst } from "@/lib/format";
import { OWNER_RESPONSE } from "../helpers/fake-auth";

describe("freshnessShort", () => {
  it("never shows a missing report as a good state", () => {
    expect(freshnessShort(null)).toEqual({ text: "No update yet", tone: "unk" });
  });

  it("uses the design system wording at each age", () => {
    expect(freshnessShort(0)).toEqual({ text: "Just now", tone: "ok" });
    expect(freshnessShort(15)).toEqual({ text: "15 min ago", tone: "ok" });
    expect(freshnessShort(16)).toEqual({ text: "16 min · may have changed", tone: "warn" });
    expect(freshnessShort(60)).toEqual({ text: "60 min · may have changed", tone: "warn" });
    expect(freshnessShort(61)).toEqual({ text: "61 min · unconfirmed", tone: "bad" });
  });
});

describe("India dates", () => {
  it("takes today's date from India time, not the phone's time zone", () => {
    expect(todayIst(new Date("2026-12-13T20:00:00Z"))).toBe("2026-12-14");
    expect(todayIst(new Date("2026-12-13T10:00:00Z"))).toBe("2026-12-13");
  });

  it("moves dates by whole days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("writes dates in long form", () => {
    expect(formatIsoDate("2026-12-14")).toBe("14 December 2026");
    expect(formatIsoDate("2027-01-03")).toBe("3 January 2027");
  });
});

function sessionWith(role: MembershipRole, status: "active" | "invited" = "active"): Session {
  return {
    ...OWNER_RESPONSE,
    memberships: [{ ...OWNER_RESPONSE.memberships[0]!, role, status }],
  };
}

describe("can", () => {
  it("lets floor staff use availability, checklist and attendance", () => {
    for (const permission of ["availability:update", "checklists:read", "attendance:self"] as const) {
      expect(can(sessionWith("Fuel attendant"), permission)).toBe(true);
    }
  });

  it("keeps HR to attendance and the accountant to nothing on the floor", () => {
    expect(can(sessionWith("HR"), "attendance:self")).toBe(true);
    expect(can(sessionWith("HR"), "availability:update")).toBe(false);
    expect(can(sessionWith("HR"), "checklists:read")).toBe(false);
    expect(can(sessionWith("Accountant"), "attendance:self")).toBe(false);
    expect(can(sessionWith("Accountant"), "outlets:read")).toBe(true);
  });

  it("gives personal clock-in to shift roles only, not the owner or general manager", () => {
    expect(canClockIn(sessionWith("Owner"))).toBe(false);
    expect(canClockIn(sessionWith("General manager"))).toBe(false);
    expect(canClockIn(sessionWith("Accountant"))).toBe(false);
    for (const role of ["Outlet manager", "Supervisor", "Fuel attendant", "HR"] as const) {
      expect(canClockIn(sessionWith(role))).toBe(true);
    }
    expect(canClockIn(null)).toBe(false);
  });

  it("gives the shift checklist to floor roles only, not the owner or general manager", () => {
    expect(canUseChecklist(sessionWith("Owner"))).toBe(false);
    expect(canUseChecklist(sessionWith("General manager"))).toBe(false);
    expect(canUseChecklist(sessionWith("HR"))).toBe(false);
    for (const role of ["Outlet manager", "Supervisor", "Fuel attendant"] as const) {
      expect(canUseChecklist(sessionWith(role))).toBe(true);
    }
  });

  it("still gives clock-in to an owner who also holds a shift role", () => {
    const owner = sessionWith("Owner");
    const both: Session = {
      ...owner,
      memberships: [...owner.memberships, { ...owner.memberships[0]!, role: "Supervisor" }],
    };
    expect(canClockIn(both)).toBe(true);
    expect(canUseChecklist(both)).toBe(true);
  });

  it("ignores roles that are not active, a missing session or a suspended business", () => {
    expect(can(sessionWith("Owner", "invited"), "availability:update")).toBe(false);
    expect(can(null, "availability:update")).toBe(false);
    const suspended = sessionWith("Owner");
    expect(
      can({ ...suspended, organization: { ...suspended.organization!, status: "suspended" } }, "availability:update"),
    ).toBe(false);
  });

  it("only counts roles from the person's own active business", () => {
    const foreign = sessionWith("Owner");
    foreign.memberships = [{ ...foreign.memberships[0]!, organizationId: "someone-else" }];
    expect(can(foreign, "availability:update")).toBe(false);
  });
});

/** Reads the server's permission table so the phone's copy cannot silently drift from it. */
function serverPermissions(): Record<string, Set<string>> {
  const source = readFileSync(
    path.resolve(__dirname, "../../../src/server/auth/permissions.ts"),
    "utf8",
  );
  const table = source.slice(source.indexOf("ROLE_PERMISSIONS"), source.indexOf("export function roleHasPermission"));
  const roles: Record<string, Set<string>> = {};
  for (const match of table.matchAll(/(?:"([A-Za-z ]+)"|([A-Za-z]+)): new Set<Permission>\(\[([\s\S]*?)\]\)/g)) {
    roles[match[1] ?? match[2]!] = new Set([...match[3]!.matchAll(/"([a-z_]+:[a-z_]+)"/g)].map((m) => m[1]!));
  }
  return roles;
}

describe("role permissions match the server", () => {
  const server = serverPermissions();

  it("finds every role in the server table", () => {
    expect(Object.keys(server).sort()).toEqual([...MEMBERSHIP_ROLES].sort());
  });

  it.each(MEMBERSHIP_ROLES)("%s has the same permissions as the server", (role) => {
    const mobile = ROLE_PERMISSIONS[role];
    // Every permission the phone checks for any role, so a new one is covered automatically.
    const checked = new Set<MobilePermission>(
      Object.values(ROLE_PERMISSIONS).flatMap((permissions) => [...permissions]),
    );
    for (const permission of checked) {
      expect({ role, permission, allowed: mobile.has(permission) }).toEqual({
        role,
        permission,
        allowed: server[role]!.has(permission),
      });
    }
  });
});
