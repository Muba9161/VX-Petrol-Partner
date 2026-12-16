import { teamIsTab, visibleTabs } from "@/features/attendant/tabs";
import { MEMBERSHIP_ROLES, type MembershipRole } from "@/features/auth/roles";
import type { Session } from "@/features/auth/types";
import {
  checkInvite,
  defaultInviteRole,
  filterInvites,
  filterMembers,
  isFiltered,
  memberAccess,
  NO_FILTERS,
  ORG_WIDE,
  teamSummary,
} from "@/features/team/team-model";
import { OWNER_RESPONSE } from "../helpers/fake-auth";
import { makeInvite, makeMember } from "../helpers/fake-team";

function sessionAs(...roles: MembershipRole[]): Session {
  return {
    ...OWNER_RESPONSE,
    memberships: roles.map((role, i) => ({ ...OWNER_RESPONSE.memberships[0]!, id: `m-${i}`, role })),
  };
}

const MEMBERS = [
  makeMember({ id: "a", name: "Vikram J.", mobile: "+919822044556", outletId: "o1" }),
  makeMember({ id: "b", name: "Anita M.", role: "Supervisor", mobile: "+919822077889", outletId: "o1" }),
  makeMember({ id: "c", name: "Suresh K.", role: "Outlet manager", mobile: "+919811033445", outletId: "o2" }),
  makeMember({ id: "d", name: "Arjun R.", role: "Owner", outletId: null, outletLabel: "All outlets" }),
];
const ids = (list: { id: string }[]) => list.map((m) => m.id);

describe("filterMembers", () => {
  it("keeps everyone with no filters", () => {
    expect(ids(filterMembers(MEMBERS, NO_FILTERS))).toEqual(["a", "b", "c", "d"]);
    expect(isFiltered(NO_FILTERS)).toBe(false);
  });

  it("searches names and mobile numbers, ignoring case and spaces around the text", () => {
    expect(ids(filterMembers(MEMBERS, { ...NO_FILTERS, query: "  anita " }))).toEqual(["b"]);
    expect(ids(filterMembers(MEMBERS, { ...NO_FILTERS, query: "9811033" }))).toEqual(["c"]);
    expect(isFiltered({ ...NO_FILTERS, query: " " })).toBe(false);
  });

  it("filters by outlet, with org-wide for people who have no outlet", () => {
    expect(ids(filterMembers(MEMBERS, { ...NO_FILTERS, outlet: "o1" }))).toEqual(["a", "b"]);
    expect(ids(filterMembers(MEMBERS, { ...NO_FILTERS, outlet: ORG_WIDE }))).toEqual(["d"]);
  });

  it("filters by role and combines filters", () => {
    expect(ids(filterMembers(MEMBERS, { query: "", outlet: "o1", role: "Supervisor" }))).toEqual(["b"]);
    expect(ids(filterMembers(MEMBERS, { query: "", outlet: "o2", role: "Supervisor" }))).toEqual([]);
    expect(isFiltered({ ...NO_FILTERS, role: "Owner" })).toBe(true);
  });

  it("searches pending invites too", () => {
    const invites = [makeInvite({ id: "i1", name: "Rohit V." }), makeInvite({ id: "i2", name: "Meena P." })];
    expect(ids(filterInvites(invites, "meena"))).toEqual(["i2"]);
    expect(ids(filterInvites(invites, ""))).toEqual(["i1", "i2"]);
  });
});

describe("teamSummary", () => {
  it("counts members and invites in words", () => {
    expect(teamSummary(1, 0)).toBe("1 team member · 0 pending invites.");
    expect(teamSummary(4, 1)).toBe("4 team members · 1 pending invite.");
  });
});

describe("memberAccess follows the server's rules", () => {
  const attendant = MEMBERS[0]!;
  const owner = MEMBERS[3]!;
  const gmInvitable: MembershipRole[] = ["Outlet manager", "Supervisor", "Fuel attendant", "HR", "Accountant"];

  it("lets the owner give any role and change anyone's access", () => {
    expect(memberAccess(sessionAs("Owner"), attendant, [])).toEqual({ roles: MEMBERSHIP_ROLES, toggle: true });
  });

  it("limits a general manager to the roles they may invite", () => {
    expect(memberAccess(sessionAs("General manager"), attendant, gmInvitable)).toEqual({
      roles: gmInvitable,
      toggle: true,
    });
  });

  it("keeps everyone but the owner away from owners, general managers and themselves", () => {
    const none = { roles: [], toggle: false };
    expect(memberAccess(sessionAs("General manager"), owner, gmInvitable)).toEqual(none);
    expect(memberAccess(sessionAs("HR"), { ...attendant, role: "General manager" }, gmInvitable)).toEqual(none);
    expect(memberAccess(sessionAs("HR"), { ...attendant, userId: "user-1" }, gmInvitable)).toEqual(none);
  });

  it("gives nothing to roles that cannot manage the team", () => {
    expect(memberAccess(sessionAs("Supervisor"), attendant, [])).toEqual({ roles: [], toggle: false });
    expect(memberAccess(null, attendant, [])).toEqual({ roles: [], toggle: false });
  });
});

describe("checkInvite", () => {
  const valid = { name: " Rohit V. ", mobile: "9833055667", role: "Fuel attendant" as const, outlet: "o1" };

  it("returns the invite, trimmed, for the chosen outlet", () => {
    expect(checkInvite(valid)).toEqual({
      input: { name: "Rohit V.", mobile: "9833055667", role: "Fuel attendant", outletId: "o1" },
    });
  });

  it("gives a business-wide role every outlet", () => {
    expect(checkInvite({ ...valid, role: "HR", outlet: ORG_WIDE })).toMatchObject({ input: { outletId: null } });
  });

  it("uses the web app's messages", () => {
    expect(checkInvite({ ...valid, name: "R", mobile: "5833055667", outlet: ORG_WIDE })).toEqual({
      errors: {
        name: "Enter the person's name.",
        mobile: "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.",
        outletId: "Select an outlet for this role.",
      },
    });
  });

  it("starts with a fuel attendant when allowed", () => {
    expect(defaultInviteRole(["Supervisor", "Fuel attendant"])).toBe("Fuel attendant");
    expect(defaultInviteRole(["HR", "Accountant"])).toBe("HR");
  });
});

describe("Team in the tab bar", () => {
  it("is a tab for the owner, general manager and HR", () => {
    for (const role of ["Owner", "General manager", "HR"] as const) expect(teamIsTab(sessionAs(role))).toBe(true);
  });

  it("moves under More for the outlet manager, whose bar is full", () => {
    expect(teamIsTab(sessionAs("Outlet manager"))).toBe(false);
    expect(visibleTabs(sessionAs("Outlet manager"))).toHaveLength(6);
  });

  it("moves under More whenever the person's roles would need a seventh tab", () => {
    expect(visibleTabs(sessionAs("Owner", "Supervisor"))).toEqual([
      "overview",
      "documents",
      "availability",
      "checklist",
      "attendance",
      "more",
    ]);
  });

  it("is not shown to roles the web keeps from Team", () => {
    for (const role of ["Supervisor", "Fuel attendant", "Accountant"] as const) {
      expect(visibleTabs(sessionAs(role))).not.toContain("team");
    }
  });
});
