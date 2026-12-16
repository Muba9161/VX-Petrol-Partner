import { readFileSync } from "node:fs";
import path from "node:path";
import type { AttendanceLog } from "@/features/attendant/schemas";
import { homeTab } from "@/features/auth/home-route";
import { MEMBERSHIP_ROLES, type MembershipRole } from "@/features/auth/roles";
import {
  OPERATIONS_ROLES,
  OUTLETS_ROLES,
  OVERVIEW_ROLES,
  SAARTHI_ROLES,
  TEAM_ROLES,
} from "@/features/auth/screen-access";
import type { Session } from "@/features/auth/types";
import {
  billingNotice,
  conditionsLeft,
  daysLabel,
  daysUntil,
  onShiftFrom,
  staffAtOutlet,
  summarizeDocuments,
} from "@/features/overview/overview-model";
import type { OutletDocument } from "@/features/documents/schemas";
import type { TeamMember } from "@/features/team/schemas";
import { OWNER_RESPONSE } from "../helpers/fake-auth";
import { makeDocument } from "../helpers/fake-documents";
import { makeMember } from "../helpers/fake-team";

const NOW = new Date("2026-12-16T06:30:00.000Z");
const inDays = (days: number) => new Date(NOW.getTime() + days * 86_400_000).toISOString();

function doc(id: string, status: OutletDocument["status"], expiresAt: string | null = null): OutletDocument {
  return makeDocument({ id, status, expiresAt });
}

describe("summarizeDocuments", () => {
  it("counts only verified documents as verified and lists the rest as needing attention", () => {
    const summary = summarizeDocuments(
      [doc("a", "verified"), doc("b", "registry_matched"), doc("c", "missing"), doc("d", "rejected")],
      NOW,
    );
    expect(summary.verified).toBe(1);
    expect(summary.total).toBe(4);
    expect(summary.needing.map((d) => d.id)).toEqual(["b", "c", "d"]);
  });

  it("lists the next three renewals soonest first, flags those within 30 days and skips expired ones", () => {
    const summary = summarizeDocuments(
      [
        doc("late", "verified", inDays(200)),
        doc("gone", "expired", inDays(-3)),
        doc("soon", "verified", inDays(12)),
        doc("edge", "verified", inDays(30)),
        doc("mid", "verified", inDays(31)),
        doc("none", "verified"),
      ],
      NOW,
    );
    expect(summary.renewals).toEqual([
      { id: "soon", title: "Doc soon", days: 12, soon: true },
      { id: "edge", title: "Doc edge", days: 30, soon: true },
      { id: "mid", title: "Doc mid", days: 31, soon: false },
    ]);
  });

  it("handles an outlet with no documents", () => {
    expect(summarizeDocuments([], NOW)).toEqual({ verified: 0, total: 0, needing: [], renewals: [] });
  });
});

describe("days", () => {
  it("rounds part days up, so something due later today reads as today", () => {
    expect(daysUntil(new Date(NOW.getTime() + 3_600_000).toISOString(), NOW)).toBe(1);
    expect(daysUntil(NOW.toISOString(), NOW)).toBe(0);
  });

  it("writes day counts in words", () => {
    expect(daysLabel(0)).toBe("Today");
    expect(daysLabel(1)).toBe("1 day");
    expect(daysLabel(45)).toBe("45 days");
  });
});

function log(id: string, userId: string, clockOutAt: string | null): AttendanceLog {
  return {
    id,
    userId,
    userName: `Person ${userId}`,
    dayLabel: "16 December 2026",
    clockInLabel: "6:02 am",
    clockOutLabel: clockOutAt ? "2:05 pm" : null,
    clockOutAt,
    durationLabel: "",
  };
}

describe("onShiftFrom", () => {
  it("keeps only open shifts, one per person", () => {
    const people = onShiftFrom([
      log("1", "u1", null),
      log("2", "u2", "2026-12-16T08:35:00.000Z"),
      log("3", "u1", null),
      log("4", "u3", null),
    ]);
    expect(people).toEqual([
      { userId: "u1", name: "Person u1", since: "6:02 am" },
      { userId: "u3", name: "Person u3", since: "6:02 am" },
    ]);
  });
});

describe("staffAtOutlet", () => {
  const member = (id: string, outletId: string | null, status: TeamMember["status"]): TeamMember =>
    makeMember({ id, outletId, status });

  it("counts active staff assigned to the outlet, not business-wide roles or other outlets", () => {
    expect(
      staffAtOutlet(
        [
          member("a", "o1", "active"),
          member("b", "o1", "invited"),
          member("c", "o1", "deactivated"),
          member("d", "o2", "active"),
          member("owner", null, "active"),
        ],
        "o1",
      ),
    ).toBe(1);
  });
});

describe("billingNotice", () => {
  const invoice = (id: string, status: "draft" | "issued" | "paid" | "void", totalPaise: number) => ({
    id,
    status,
    totalPaise,
  });

  it("totals issued and draft invoices in rupees", () => {
    expect(
      billingNotice({
        subscription: { status: "active" },
        invoices: [
          invoice("1", "issued", 17_688_200),
          invoice("2", "draft", 10_000_000),
          invoice("3", "paid", 50_000),
        ],
      }),
    ).toBe("Billing notice: ₹2,76,882 due across 2 invoices.");
  });

  it("says when the plan is not active, and nothing when all is paid", () => {
    expect(billingNotice({ subscription: null, invoices: [] })).toBe(
      "Subscription inactive. Activate your plan to enable the Saarthi listing.",
    );
    expect(billingNotice({ subscription: { status: "active" }, invoices: [invoice("1", "paid", 1)] })).toBeNull();
  });
});

it("words the remaining Saarthi conditions", () => {
  expect(conditionsLeft(1)).toBe("1 condition left before this outlet is shared with Saarthi.");
  expect(conditionsLeft(3)).toBe("3 conditions left before this outlet is shared with Saarthi.");
});

function sessionWith(role: MembershipRole): Session {
  return { ...OWNER_RESPONSE, memberships: [{ ...OWNER_RESPONSE.memberships[0]!, role }] };
}

describe("first screen after sign-in", () => {
  it.each([
    ["Owner", "overview"],
    ["General manager", "overview"],
    ["Outlet manager", "overview"],
    ["Supervisor", "overview"],
    ["HR", "overview"],
    ["Accountant", "overview"],
    ["Fuel attendant", "availability"],
  ] as const)("%s starts on %s", (role, tab) => {
    expect(homeTab(sessionWith(role))).toBe(tab);
  });

  it("falls back to the account page with no active role", () => {
    expect(homeTab(null)).toBe("account");
  });
});

describe("Portal page roles match the web portal", () => {
  /** The roles the web navigation (`src/features/portal/nav.ts`) gives one page. */
  function webRolesFor(label: string): string[] {
    const nav = readFileSync(path.resolve(__dirname, "../../../src/features/portal/nav.ts"), "utf8");
    const entry = nav.slice(nav.indexOf(`label: "${label}"`));
    const list = entry.slice(entry.indexOf("allowedRoles: ["), entry.indexOf("]"));
    return [...list.matchAll(/"([A-Za-z ]+)"/g)].map((m) => m[1]!);
  }

  it.each([
    ["Overview", OVERVIEW_ROLES],
    ["Outlets", OUTLETS_ROLES],
    ["Team", TEAM_ROLES],
    ["Operations", OPERATIONS_ROLES],
    ["Saarthi listing", SAARTHI_ROLES],
  ] as const)("gives %s to the same roles as the web navigation", (label, roles) => {
    expect([...roles].sort()).toEqual(webRolesFor(label).sort());
    for (const role of roles) expect(MEMBERSHIP_ROLES).toContain(role);
  });
});
