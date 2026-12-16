import {
  needsCoordinates,
  previewFuels,
  previewMeta,
  statusLead,
  SYNC_STATUS,
  syncTime,
  syncTitle,
} from "@/features/saarthi/saarthi-model";
import { saarthiStatusSchema } from "@/features/saarthi/schemas";
import { makeSaarthiStatus } from "../helpers/fake-saarthi";

const condition = (key: string, ok: boolean) => ({ key, label: key, detail: "", ok });

describe("status line", () => {
  it("counts the conditions still to meet, by name of the outlet", () => {
    const status = makeSaarthiStatus({
      conditions: [condition("org_active", true), condition("compliance_verified", false), condition("location_verified", false)],
    });
    expect(statusLead(status, "City Outlet")).toBe("2 conditions left before City Outlet is shared with Saarthi.");
    expect(statusLead(makeSaarthiStatus({ conditions: [condition("outlet_open", false)] }), "City Outlet")).toBe(
      "1 condition left before City Outlet is shared with Saarthi.",
    );
  });

  it("says the outlet is served once eligible", () => {
    expect(statusLead(makeSaarthiStatus({ eligible: true }), "City Outlet")).toBe(
      "All six conditions are met. Approved public outlet records are served to Saarthi.",
    );
  });

  it("asks for coordinates only when the location condition is not met", () => {
    expect(needsCoordinates(makeSaarthiStatus({ conditions: [condition("location_verified", false)] }))).toBe(true);
    expect(needsCoordinates(makeSaarthiStatus({ conditions: [condition("location_verified", true)] }))).toBe(false);
    expect(needsCoordinates(makeSaarthiStatus({ conditions: [condition("compliance_verified", false)] }))).toBe(false);
  });
});

describe("driver preview", () => {
  it("lists each fuel with its state, and a fuel with no report as Unknown, never Available", () => {
    const preview = {
      ...makeSaarthiStatus().publicPreview,
      fuel_types: ["petrol", "diesel", "cng"] as const,
      availability_by_fuel: {
        petrol: { state: "available" as const, age_minutes: 4 },
        diesel: { state: "unknown" as const, age_minutes: null },
      },
    };
    expect(previewFuels({ ...preview, fuel_types: [...preview.fuel_types] })).toEqual([
      { fuelCode: "petrol", name: "Petrol", stateLabel: "Available", minutes: 4 },
      { fuelCode: "diesel", name: "Diesel", stateLabel: "Unknown", minutes: null },
      { fuelCode: "cng", name: "CNG", stateLabel: "Unknown", minutes: null },
    ]);
  });

  it("shows hours and whether the outlet is open", () => {
    const preview = makeSaarthiStatus().publicPreview;
    expect(previewMeta(preview)).toBe("6:00 am – 10:00 pm · Open");
    expect(previewMeta({ ...preview, operational_status: "closed" })).toBe("6:00 am – 10:00 pm · Closed");
  });
});

describe("sync activity", () => {
  it("names the snapshot and whether it was withheld", () => {
    expect(syncTitle({ syncType: "availability_update", eligible: true })).toBe("Availability update · Eligible public payload");
    expect(syncTitle({ syncType: "eligibility_change", eligible: false })).toBe("Eligibility change · Not eligible (withheld)");
  });

  it("dates each snapshot in the Indian style", () => {
    expect(syncTime(new Date(2026, 11, 16, 14, 5).toISOString())).toBe("16 December 2026 · 2:05 pm");
  });

  it("labels every delivery state in words, with failure shown as an error", () => {
    expect(SYNC_STATUS.delivered).toEqual({ label: "Delivered", tone: "success" });
    expect(SYNC_STATUS.failed).toEqual({ label: "Failed", tone: "error" });
    expect(SYNC_STATUS.queued.label).toBe("Queued");
    expect(SYNC_STATUS.skipped.label).toBe("Skipped");
  });
});

describe("status response", () => {
  const server = {
    outletId: "o1",
    eligible: false,
    visible: true,
    conditions: [{ key: "org_active", label: "Business active", detail: "In good standing", ok: true }],
    publicPreview: {
      outlet_id: "o1",
      public_name: "City Outlet · Pune",
      brand: "IOCL",
      address: "Shivaji Nagar",
      city: "Pune",
      state: "Maharashtra",
      pincode: "411005",
      latitude: null,
      longitude: null,
      fuel_types: ["petrol"],
      facilities: [],
      operating_hours: "Open 24 hours",
      operational_status: "open",
      availability_by_fuel: {
        petrol: { state: "limited", freshness: "fresh", age_minutes: 3, reported_at: "x", source: "owner_portal", note: null },
      },
      saarthi_visibility_eligibility: false,
      updated_at: "2026-12-16T09:00:00.000Z",
    },
    syncLogs: [
      { id: "s1", syncType: "profile_update", eligible: false, status: "skipped", errorMessage: null, createdAt: "2026-12-16T09:00:00.000Z" },
    ],
  };

  it("reads the server's full answer", () => {
    const parsed = saarthiStatusSchema.parse(server);
    expect(parsed.publicPreview.availability_by_fuel.petrol?.state).toBe("limited");
    expect(parsed.syncLogs[0]!.status).toBe("skipped");
  });

  it("rejects a delivery state the app does not know", () => {
    const bad = { ...server, syncLogs: [{ ...server.syncLogs[0], status: "lost" }] };
    expect(saarthiStatusSchema.safeParse(bad).success).toBe(false);
  });
});
