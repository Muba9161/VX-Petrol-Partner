import { describe, expect, it } from "vitest";
import {
  evaluateSaarthiEligibility,
  type EligibilityOrganizationInput,
  type EligibilityOutletInput,
} from "@/server/availability/eligibility.service";
import { computeFreshness } from "@/server/availability/freshness.service";
import { buildSaarthiPublicOutletPayload } from "@/server/availability/saarthi.service";

const BASE_ORG: EligibilityOrganizationInput = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Arjun Fuels Pvt. Ltd.",
  status: "active",
};

const BASE_OUTLET: EligibilityOutletInput & {
  omcBrand: string;
  fuels: ("petrol" | "diesel" | "cng" | "ev" | "premium_petrol" | "premium_diesel")[];
  facilities: string[];
  updatedAt: Date;
} = {
  id: "22222222-2222-2222-2222-222222222222",
  name: "Highway Outlet · NH-48, Gurugram",
  omcBrand: "IOCL",
  address: "NH-48, Sector 37, Gurugram, Haryana 122001",
  city: "Gurugram",
  state: "Haryana",
  pincode: "122001",
  latitude: 28.4421,
  longitude: 77.0185,
  hours: "Open · 24 hours",
  fuels: ["petrol", "diesel", "ev"],
  facilities: ["Air & Water", "UPI Payments"],
  isOpen: true,
  saarthiVisibilityEnabled: true,
  verificationStatus: "verified",
  updatedAt: new Date("2026-12-06T10:00:00Z"),
};

describe("computeFreshness boundaries", () => {
  const now = new Date("2026-12-06T12:00:00Z");

  it("classifies null reportedAt or unknown state as unknown", () => {
    expect(computeFreshness({ state: "available", reportedAt: null, now })).toEqual({
      freshness: "unknown",
      ageMinutes: null,
      label: "Unknown availability",
      tone: "unk",
    });

    expect(
      computeFreshness({
        state: "unknown",
        reportedAt: new Date("2026-12-06T11:59:00Z"),
        now,
      }),
    ).toEqual({
      freshness: "unknown",
      ageMinutes: null,
      label: "Unknown availability",
      tone: "unk",
    });
  });

  it("classifies 0m and 15m as fresh, 16m and 60m as reported_earlier, and 61m as unconfirmed", () => {
    const at = (minsAgo: number) => new Date(now.getTime() - minsAgo * 60_000);

    expect(computeFreshness({ state: "available", reportedAt: at(0), now })).toMatchObject({
      freshness: "fresh",
      ageMinutes: 0,
      tone: "ok",
    });
    expect(computeFreshness({ state: "available", reportedAt: at(15), now })).toMatchObject({
      freshness: "fresh",
      ageMinutes: 15,
      tone: "ok",
    });
    expect(computeFreshness({ state: "limited", reportedAt: at(16), now })).toMatchObject({
      freshness: "reported_earlier",
      ageMinutes: 16,
      tone: "warn",
    });
    expect(computeFreshness({ state: "limited", reportedAt: at(60), now })).toMatchObject({
      freshness: "reported_earlier",
      ageMinutes: 60,
      tone: "warn",
    });
    expect(computeFreshness({ state: "unavailable", reportedAt: at(61), now })).toMatchObject({
      freshness: "unconfirmed",
      ageMinutes: 61,
      tone: "bad",
    });
  });
});

describe("6-gate Saarthi eligibility evaluator", () => {
  it("returns eligible = true only when all 6 conditions hold", () => {
    const res = evaluateSaarthiEligibility({
      organization: BASE_ORG,
      outlet: BASE_OUTLET,
      subscription: { active: true, detail: "Subscription active" },
    });
    expect(res.eligible).toBe(true);
    expect(res.conditions).toHaveLength(6);
    expect(res.conditions.every((c) => c.ok)).toBe(true);
  });

  it("sets eligible = false if any single gate fails", () => {
    const cases: Array<{
      name: string;
      org?: Partial<EligibilityOrganizationInput>;
      outlet?: Partial<EligibilityOutletInput>;
      sub?: { active: boolean; detail: string };
    }> = [
      { name: "org suspended", org: { status: "suspended" } },
      { name: "subscription inactive", sub: { active: false, detail: "Payment overdue" } },
      { name: "outlet unverified", outlet: { verificationStatus: "in_review" } },
      { name: "missing latitude", outlet: { latitude: null } },
      { name: "missing longitude", outlet: { longitude: null } },
      { name: "visibility switched off", outlet: { saarthiVisibilityEnabled: false } },
      { name: "outlet marked closed", outlet: { isOpen: false } },
    ];

    for (const c of cases) {
      const res = evaluateSaarthiEligibility({
        organization: { ...BASE_ORG, ...(c.org ?? {}) },
        outlet: { ...BASE_OUTLET, ...(c.outlet ?? {}) },
        subscription: c.sub ?? { active: true, detail: "Subscription active" },
      });
      expect(res.eligible, `expected eligible=false for case: ${c.name}`).toBe(false);
    }
  });
});

describe("Saarthi strict public payload sanitizer", () => {
  it("serializes only approved public fields and never leaks PII, PAN, documents, or staff", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    const noisyOutlet = {
      ...BASE_OUTLET,
      pan: "AABCA1234F",
      panEncrypted: "secret",
      gstin: "06AABCA1234F1Z5",
      email: "owner@example.com",
      mobile: "+919811011223",
      documents: [{ id: "doc1" }],
      staff: [{ name: "Vikram" }],
    };

    const payload = buildSaarthiPublicOutletPayload({
      outlet: noisyOutlet,
      availabilityRows: [
        {
          fuelCode: "petrol",
          state: "available",
          updateSource: "owner_portal",
          note: "All dispensers open",
          reportedAt: new Date("2026-12-06T11:55:00Z"),
          updatedAt: new Date("2026-12-06T11:55:00Z"),
        },
      ],
      eligible: true,
      now,
    });

    const jsonText = JSON.stringify(payload);
    for (const forbidden of [
      "pan",
      "panEncrypted",
      "gstin",
      "email",
      "mobile",
      "documents",
      "staff",
      "AABCA1234F",
      "9811011223",
    ]) {
      expect(jsonText).not.toContain(forbidden);
    }

    expect(payload.availability_by_fuel.petrol).toMatchObject({
      state: "available",
      freshness: "fresh",
      age_minutes: 5,
      source: "owner_portal",
    });
    expect(payload.availability_by_fuel.ev).toMatchObject({
      state: "unknown",
      freshness: "unknown",
      age_minutes: null,
      reported_at: null,
    });
  });
});
