import {
  assetCount,
  checkEquipment,
  checkTicket,
  equipmentMeta,
  filterTickets,
  operationsSections,
  parseIndianDate,
  sectionsSummary,
  ticketMeta,
} from "@/features/operations/operations-model";
import type { MembershipRole } from "@/features/auth/roles";
import type { Session } from "@/features/auth/types";
import { ApiClientError, placeFieldErrors } from "@/lib/api/errors";
import { OWNER_RESPONSE } from "../helpers/fake-auth";
import { makeEquipment, makeTicket } from "../helpers/fake-operations";

function sessionWith(role: MembershipRole): Session {
  return { ...OWNER_RESPONSE, memberships: [{ ...OWNER_RESPONSE.memberships[0]!, role }] };
}

describe("Operations sections", () => {
  it.each([
    ["Owner", ["maintenance", "equipment", "shifts", "leave"]],
    ["General manager", ["maintenance", "equipment", "shifts", "leave"]],
    ["Outlet manager", ["maintenance", "equipment", "shifts", "leave"]],
    // Supervisors do not decide leave; the server shows them only their own requests.
    ["Supervisor", ["maintenance", "equipment", "shifts"]],
    // HR has no ticket or equipment access on the server.
    ["HR", ["shifts", "leave"]],
    // The web does not give Operations to these roles, even where the server lets them read tickets.
    ["Fuel attendant", []],
    ["Accountant", []],
  ] as const)("%s sees %j", (role, expected) => {
    expect(operationsSections(sessionWith(role)).map((s) => s.value)).toEqual(expected);
  });

  it("sees nothing when signed out", () => {
    expect(operationsSections(null)).toEqual([]);
  });

  it("summarises the sections for the More row", () => {
    expect(sectionsSummary([{ label: "Maintenance" }, { label: "Equipment" }])).toBe("Maintenance and equipment");
    expect(sectionsSummary([{ label: "Maintenance" }, { label: "Equipment" }, { label: "Leave" }])).toBe(
      "Maintenance, equipment and leave",
    );
    expect(sectionsSummary([{ label: "Leave" }])).toBe("Leave");
  });
});

describe("Tickets", () => {
  const tickets = [
    makeTicket({ id: "t1", status: "open" }),
    makeTicket({ id: "t2", status: "in_progress" }),
    makeTicket({ id: "t3", status: "resolved" }),
  ];

  it("filters by status", () => {
    expect(filterTickets(tickets, "all").map((t) => t.id)).toEqual(["t1", "t2", "t3"]);
    expect(filterTickets(tickets, "in_progress").map((t) => t.id)).toEqual(["t2"]);
  });

  it("describes priority, equipment and reporter", () => {
    expect(ticketMeta(makeTicket({ id: "t", priority: "high" }))).toBe("High · by Vikram J.");
    expect(ticketMeta(makeTicket({ id: "t", priority: "critical", equipmentName: "Dispenser 1" }))).toBe(
      "Critical · Dispenser 1 · by Vikram J.",
    );
  });

  it("needs a title of at least three letters, and trims what is sent", () => {
    expect(checkTicket({ title: " ab ", description: "", priority: "low", equipmentId: null })).toEqual({
      errors: { title: "Describe what needs attention." },
    });
    expect(checkTicket({ title: " Hose crack ", description: " Leaks at night ", priority: "high", equipmentId: "e1" })).toEqual({
      input: { title: "Hose crack", description: "Leaks at night", priority: "high", equipmentId: "e1" },
    });
  });
});

describe("Equipment", () => {
  it("describes category, code and warranty", () => {
    expect(equipmentMeta(makeEquipment({ id: "e" }))).toBe("Dispenser · MPD-01");
    expect(equipmentMeta(makeEquipment({ id: "e", category: "pos_terminal", warrantyUntil: "2027-03-31" }))).toBe(
      "POS / UPI terminal · MPD-01 · warranty until 31 March 2027",
    );
  });

  it("counts assets", () => {
    expect(assetCount(1)).toBe("1 registered asset");
    expect(assetCount(3)).toBe("3 registered assets");
  });

  it("reads Indian dates and refuses impossible ones", () => {
    expect(parseIndianDate("31/03/2027")).toBe("2027-03-31");
    expect(parseIndianDate("1-4-2027")).toBe("2027-04-01");
    expect(parseIndianDate("29/02/2028")).toBe("2028-02-29");
    expect(parseIndianDate("29/02/2027")).toBeNull();
    expect(parseIndianDate("31/04/2027")).toBeNull();
    expect(parseIndianDate("2027-03-31")).toBeNull();
    expect(parseIndianDate("soon")).toBeNull();
  });

  it("checks the form with the web's messages", () => {
    expect(checkEquipment({ name: "D", category: "tank", serialOrCode: " ", warrantyUntil: "31/02/2027" })).toEqual({
      errors: {
        name: "Enter equipment name.",
        serialOrCode: "Enter serial or asset code.",
        warrantyUntil: "Enter the date as DD/MM/YYYY.",
      },
    });
    expect(checkEquipment({ name: " Tank 1 ", category: "tank", serialOrCode: " UGT-1 ", warrantyUntil: "" })).toEqual({
      input: { name: "Tank 1", category: "tank", serialOrCode: "UGT-1", warrantyUntil: null },
    });
  });
});

describe("Placing a failed save's messages", () => {
  const FIELDS = ["name", "mobile"] as const;

  it("puts known field messages under their fields", () => {
    const error = new ApiClientError(409, "conflict", "Taken.", { mobile: "Already on your team." });
    expect(placeFieldErrors(error, FIELDS, "Fallback.")).toEqual({ mobile: "Already on your team." });
  });

  it("turns a message for a hidden field into one form message", () => {
    const error = new ApiClientError(400, "invalid", "Check the form.", { name: "Too short.", role: "Bad role." });
    expect(placeFieldErrors(error, FIELDS, "Fallback.")).toEqual({ name: "Too short.", form: "Check the form." });
  });

  it("falls back when the error is not from the server", () => {
    expect(placeFieldErrors(new Error("offline"), FIELDS, "Fallback.")).toEqual({ form: "Fallback." });
  });
});
