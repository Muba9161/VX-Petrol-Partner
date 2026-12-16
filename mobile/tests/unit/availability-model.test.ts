import {
  availabilitySource,
  FRESHNESS_LEGEND,
  logAge,
  logMeta,
  logTitle,
} from "@/features/attendant/availability-model";
import { outletAvailabilitySchema } from "@/features/attendant/schemas";
import type { MembershipRole } from "@/features/auth/roles";
import type { Session } from "@/features/auth/types";
import { makeAvailabilityLog } from "../helpers/fake-availability";
import { OWNER_RESPONSE } from "../helpers/fake-auth";

function sessionWith(...roles: MembershipRole[]): Session {
  return {
    ...OWNER_RESPONSE,
    memberships: roles.map((role) => ({ ...OWNER_RESPONSE.memberships[0]!, role })),
  };
}

describe("availabilitySource", () => {
  it("records portal roles as the owner portal, as the web portal does", () => {
    for (const role of ["Owner", "General manager", "Outlet manager", "Supervisor"] as const) {
      expect(availabilitySource(sessionWith(role))).toBe("owner_portal");
    }
  });

  it("records floor staff as the attendant app", () => {
    expect(availabilitySource(sessionWith("Fuel attendant"))).toBe("attendant_app");
  });

  it("treats a person with both kinds of role as a portal user", () => {
    expect(availabilitySource(sessionWith("Fuel attendant", "Supervisor"))).toBe("owner_portal");
  });
});

describe("history rows", () => {
  it("names the fuel and the new state", () => {
    expect(logTitle(makeAvailabilityLog({ id: "a", fuelCode: "premium_diesel", newState: "limited" }))).toBe(
      "Premium Diesel set to Limited",
    );
    expect(logTitle(makeAvailabilityLog({ id: "b", newState: "unknown" }))).toBe("Petrol set to Unknown");
  });

  it("says who, from where, and any note", () => {
    expect(logMeta(makeAvailabilityLog({ id: "a", updatedByName: "Arjun R.", updateSource: "owner_portal", note: "Tanker at 6:00 pm" }))).toBe(
      "by Arjun R. · Owner portal · Tanker at 6:00 pm",
    );
    expect(logMeta(makeAvailabilityLog({ id: "b", updatedByName: null, updateSource: "system_expiry" }))).toBe("by Staff · System");
  });

  it("shows how long ago, then the time, then the date for older changes", () => {
    const now = new Date(2026, 11, 16, 15, 0);
    const at = (date: Date) => date.toISOString();
    expect(logAge(at(new Date(2026, 11, 16, 14, 59, 30)), now)).toBe("Just now");
    expect(logAge(at(new Date(2026, 11, 16, 14, 48)), now)).toBe("12 min ago");
    expect(logAge(at(new Date(2026, 11, 16, 9, 5)), now)).toBe("9:05 am");
    expect(logAge(at(new Date(2026, 11, 14, 18, 30)), now)).toBe("14 December 2026 · 6:30 pm");
  });

  it("never shows a negative age when the phone clock is behind", () => {
    const now = new Date(2026, 11, 16, 15, 0);
    expect(logAge(new Date(2026, 11, 16, 15, 3).toISOString(), now)).toBe("Just now");
  });
});

describe("freshness key", () => {
  it("lists the four states in order and never calls unknown available", () => {
    expect(FRESHNESS_LEGEND.map((item) => item.title)).toEqual(["Fresh", "May have changed", "Unconfirmed", "Unknown"]);
    expect(FRESHNESS_LEGEND[3]!.detail).toBe("No recent update. Never shown as available.");
  });
});

describe("availability response", () => {
  it("reads the server's history, ignoring fields the app does not use", () => {
    const parsed = outletAvailabilitySchema.parse({
      outletId: "o1",
      fuels: [{ fuelCode: "petrol", state: "available", ageMinutes: 3, tone: "ok", reportedAt: "x" }],
      logs: [
        {
          id: "l1",
          fuelCode: "petrol",
          previousState: null,
          newState: "available",
          updateSource: "owner_portal",
          note: null,
          updatedByName: "Arjun R.",
          createdAt: "2026-12-16T09:00:00.000Z",
        },
      ],
    });
    expect(parsed.logs[0]!.updateSource).toBe("owner_portal");
  });

  it("rejects a source the app does not know", () => {
    const result = outletAvailabilitySchema.safeParse({
      outletId: "o1",
      fuels: [],
      logs: [makeAvailabilityLog({ id: "l1", updateSource: "kiosk" as never })],
    });
    expect(result.success).toBe(false);
  });
});
