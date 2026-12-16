import {
  checkOutletForm,
  DEFAULT_HOURS,
  filterOutlets,
  hoursTag,
  initialValues,
  type OutletFormValues,
} from "@/features/outlets/outlet-form";
import { makeOutlet } from "../helpers/fake-outlets";

function form(overrides: Partial<OutletFormValues> = {}): OutletFormValues {
  return {
    ...initialValues(null, "entity-1"),
    name: "Ring Road Outlet · Nagpur",
    label: "Ring Road",
    address: "Plot 4, Ring Road",
    city: "Nagpur",
    state: "Maharashtra",
    pincode: "440001",
    ...overrides,
  };
}

function errorsOf(values: OutletFormValues, otherLabels: string[] = []) {
  const checked = checkOutletForm(values, otherLabels);
  return "errors" in checked ? checked.errors : {};
}

describe("checkOutletForm", () => {
  it("builds the outlet body with trimmed values and the web's default hours", () => {
    const checked = checkOutletForm(form({ name: "  Ring Road Outlet  ", hours: " " }), []);
    expect(checked).toEqual({
      newEntity: null,
      outlet: {
        name: "Ring Road Outlet",
        label: "Ring Road",
        omcBrand: "IOCL",
        address: "Plot 4, Ring Road",
        city: "Nagpur",
        state: "Maharashtra",
        pincode: "440001",
        latitude: null,
        longitude: null,
        hours: DEFAULT_HOURS,
        fuels: ["petrol", "diesel"],
        isOpen: true,
      },
    });
  });

  it("asks for a new entity's details and sends the PAN and GSTIN in capitals", () => {
    expect(errorsOf(form({ entityId: null }))).toMatchObject({
      legalName: "Enter the legal business name.",
      pan: expect.stringMatching(/valid 10-character PAN/),
    });
    const checked = checkOutletForm(
      form({ entityId: null, legalName: "Arjun Fuels", pan: "aabca1234f", gstin: "27aabca1234f1z5", entityType: "pvt_ltd" }),
      [],
    );
    expect(checked).toMatchObject({
      newEntity: { legalName: "Arjun Fuels", entityType: "pvt_ltd", pan: "AABCA1234F", gstin: "27AABCA1234F1Z5" },
    });
  });

  it("allows no GSTIN but rejects a malformed one", () => {
    const base = { entityId: null, legalName: "Arjun Fuels", pan: "AABCA1234F" };
    expect(checkOutletForm(form({ ...base, gstin: "" }), [])).toMatchObject({ newEntity: { gstin: null } });
    expect(errorsOf(form({ ...base, gstin: "27AABCA1234F" }))).toEqual({ gstin: "Enter a valid 15-character GSTIN." });
  });

  it("does not ask for entity details when an existing entity is chosen", () => {
    expect(errorsOf(form({ legalName: "", pan: "" }))).toEqual({});
  });

  it("checks the outlet fields with the server's messages", () => {
    expect(errorsOf(form({ name: "ab", label: "x", address: "short", city: "", state: "M", pincode: "012345", fuels: [] }))).toEqual({
      name: "Enter the outlet name.",
      label: "Enter a short name for the outlet switcher.",
      address: "Enter the full street address.",
      city: "Enter the city.",
      state: "Enter the state.",
      pincode: "Enter a valid 6-digit Indian pincode.",
      fuels: "Choose at least one fuel type.",
    });
  });

  it("keeps short names unique, ignoring case", () => {
    expect(errorsOf(form({ label: "ring road" }), ["Ring Road"])).toEqual({
      label: "Another outlet already uses this short name.",
    });
  });

  it("reads optional coordinates and rejects ones out of range", () => {
    expect(checkOutletForm(form({ latitude: "28.4421", longitude: " 77.0185 " }), [])).toMatchObject({
      outlet: { latitude: 28.4421, longitude: 77.0185 },
    });
    expect(errorsOf(form({ latitude: "91", longitude: "east" }))).toEqual({
      latitude: "Enter a valid latitude (-90 to 90).",
      longitude: "Enter a valid longitude (-180 to 180).",
    });
  });
});

describe("initialValues", () => {
  it("prefills an outlet being edited", () => {
    const outlet = makeOutlet({ id: "o1", latitude: 18.5, longitude: null, fuels: ["cng"], isOpen: false });
    expect(initialValues(outlet, "other")).toMatchObject({
      entityId: "entity-1",
      latitude: "18.5",
      longitude: "",
      fuels: ["cng"],
      isOpen: false,
    });
  });

  it("starts a new outlet on the first entity, or on a new entity when there is none", () => {
    expect(initialValues(null, "entity-9").entityId).toBe("entity-9");
    expect(initialValues(null, null).entityId).toBeNull();
  });
});

describe("outlet list helpers", () => {
  const outlets = [
    makeOutlet({ id: "a", name: "Highway Outlet", city: "Gurugram", state: "Haryana", omcBrand: "BPCL" }),
    makeOutlet({ id: "b", name: "City Outlet", city: "Pune", state: "Maharashtra", omcBrand: "IOCL" }),
  ];

  it("searches name, city, state and OMC, ignoring case and spaces", () => {
    expect(filterOutlets(outlets, " bpcl ").map((o) => o.id)).toEqual(["a"]);
    expect(filterOutlets(outlets, "maharashtra").map((o) => o.id)).toEqual(["b"]);
    expect(filterOutlets(outlets, "")).toHaveLength(2);
    expect(filterOutlets(outlets, "chennai")).toEqual([]);
  });

  it("shortens the hours for the card tag", () => {
    expect(hoursTag("Open · 24 hours")).toBe("24 hours");
    expect(hoursTag("6:00 am – 10:00 pm")).toBe("6:00 am – 10:00 pm");
  });
});
