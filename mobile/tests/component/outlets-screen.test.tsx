import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { documentsApi } from "@/features/documents/api";
import { listOutlets, outletsApi } from "@/features/outlets/api";
import { OutletsScreen } from "@/features/outlets/screens/OutletsScreen";
import { saarthiApi } from "@/features/saarthi/api";
import { teamApi } from "@/features/team/api";
import { ApiClientError } from "@/lib/api/errors";
import { renderSignedIn } from "../helpers/app-harness";
import { makeDocument } from "../helpers/fake-documents";
import { makeOutlet } from "../helpers/fake-outlets";
import { makeSaarthiStatus } from "../helpers/fake-saarthi";
import { makeMember, makeTeam } from "../helpers/fake-team";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({
  listOutlets: jest.fn(),
  outletsApi: { create: jest.fn(), update: jest.fn(), entities: jest.fn(), createEntity: jest.fn() },
}));
jest.mock("@/features/documents/api", () => ({ documentsApi: { list: jest.fn() } }));
jest.mock("@/features/saarthi/api", () => ({ saarthiApi: { status: jest.fn() } }));
jest.mock("@/features/team/api", () => ({ teamApi: { list: jest.fn() } }));

const outlets = listOutlets as jest.MockedFunction<typeof listOutlets>;
const api = outletsApi as jest.Mocked<typeof outletsApi>;
const docs = documentsApi as jest.Mocked<typeof documentsApi>;
const saarthi = saarthiApi as jest.Mocked<typeof saarthiApi>;
const team = teamApi as jest.Mocked<typeof teamApi>;

const CITY = makeOutlet({ id: "outlet-1", name: "City Outlet · Pune", label: "City Outlet", fuels: ["petrol", "cng"] });
const HIGHWAY = makeOutlet({
  id: "outlet-2",
  name: "Highway Outlet · NH-48",
  label: "Highway",
  address: "Km 42, NH-48",
  city: "Gurugram",
  state: "Haryana",
  pincode: "122001",
  omcBrand: "BPCL",
  isOpen: false,
});
const ENTITY = {
  id: "entity-1",
  legalName: "Arjun Fuels Pvt Ltd",
  entityType: "pvt_ltd" as const,
  panMasked: "AAB•••234F",
  gstin: null,
};

beforeEach(() => {
  outlets.mockResolvedValue([CITY, HIGHWAY]);
  api.entities.mockResolvedValue([ENTITY]);
  api.update.mockImplementation((id, input) =>
    Promise.resolve({ ...(id === CITY.id ? CITY : HIGHWAY), ...input }),
  );
  api.create.mockImplementation((input) => Promise.resolve(makeOutlet({ id: "outlet-3", ...input })));
  api.createEntity.mockResolvedValue({ ...ENTITY, id: "entity-2", legalName: "New Fuels" });
  docs.list.mockImplementation((id) =>
    Promise.resolve(
      id === CITY.id
        ? [makeDocument({ id: "d1", status: "verified" }), makeDocument({ id: "d2", status: "missing" })]
        : [],
    ),
  );
  saarthi.status.mockImplementation((id) =>
    Promise.resolve(makeSaarthiStatus({ outletId: id, eligible: id === CITY.id, visible: true })),
  );
  team.list.mockResolvedValue(
    makeTeam({
      members: [
        makeMember({ id: "m1", name: "Vikram J.", outletId: CITY.id }),
        makeMember({ id: "m2", name: "Anita M.", role: "Supervisor", outletId: CITY.id }),
        makeMember({ id: "m3", name: "Arjun R.", role: "Owner", outletId: null }),
      ],
    }),
  );
});

/** The card that holds the given outlet name. */
async function cardOf(name: string) {
  const title = await screen.findByText(name);
  let node = title.parent;
  while (node && !within(node).queryByRole("button", { name: "Make active" })) node = node.parent;
  if (!node) throw new Error(`No card for ${name}`);
  return within(node);
}

describe("Outlets for the owner", () => {
  it("lists each outlet with its entity, live and open state, documents, tags and staff", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });

    expect(await screen.findByText(/^2 outlets on your account\./)).toBeTruthy();
    const city = await cardOf("City Outlet · Pune");
    expect(await city.findByText("Live on Saarthi")).toBeTruthy();
    expect(city.getByText("Open")).toBeTruthy();
    expect(await city.findByText("Arjun Fuels Pvt Ltd (AAB•••234F)")).toBeTruthy();
    expect(await city.findByText("1 of 2")).toBeTruthy();
    expect(await city.findByText("2 staff")).toBeTruthy();
    for (const tag of ["IOCL", "Petrol", "CNG", "Pune, Maharashtra · 411001", "24 hours"]) {
      expect(city.getByText(tag)).toBeTruthy();
    }

    const highway = await cardOf("Highway Outlet · NH-48");
    expect(await highway.findByText("Not live yet")).toBeTruthy();
    expect(highway.getByText("Closed")).toBeTruthy();
    expect(await highway.findByText("0 staff")).toBeTruthy();
  });

  it("searches and clears the search", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    await screen.findByText("City Outlet · Pune");

    await fireEvent.changeText(screen.getByLabelText("Search outlets"), "bpcl");
    expect(screen.queryByText("City Outlet · Pune")).toBeNull();
    expect(screen.getByText("Highway Outlet · NH-48")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Search outlets"), "chennai");
    expect(screen.getByText("No outlet matches “chennai”.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByText("City Outlet · Pune")).toBeTruthy();
  });

  it("marks an outlet open and says so", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    const toggle = await screen.findByRole("switch", { name: "Mark Highway as open" });

    await fireEvent.press(toggle);

    expect(api.update).toHaveBeenCalledWith("outlet-2", { isOpen: true });
    expect(await screen.findByText("Outlet marked open")).toBeTruthy();
  });

  it("moves the switch back and says why when the change is refused", async () => {
    api.update.mockRejectedValue(new ApiClientError(403, "FORBIDDEN", "You do not have permission for this outlet action."));
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    const toggle = await screen.findByRole("switch", { name: "Mark Highway as open" });
    // The reload after the failure never returns, so only the rollback can move the switch back.
    outlets.mockReturnValue(new Promise(() => {}));

    await fireEvent.press(toggle);

    expect(await screen.findByText("Update failed")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Mark Highway as open" }).props.accessibilityState).toMatchObject({
        checked: false,
      }),
    );
  });

  it("opens an outlet's documents with that outlet chosen", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    const highway = await cardOf("Highway Outlet · NH-48");
    await fireEvent.press(highway.getByRole("button", { name: "Documents" }));
    expect(router.navigate).toHaveBeenCalledWith("/documents");
  });

  it("adds an outlet on an existing entity", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Add outlet" }));

    expect(await screen.findByRole("radio", { name: "Arjun Fuels Pvt Ltd (AAB•••234F)" })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Outlet name"), "Ring Road Outlet · Nagpur");
    await fireEvent.changeText(screen.getByLabelText("Short name"), "Ring Road");
    await fireEvent.press(screen.getByRole("radio", { name: "HPCL" }));
    await fireEvent.changeText(screen.getByLabelText("Street address"), "Plot 4, Ring Road");
    await fireEvent.changeText(screen.getByLabelText("City"), "Nagpur");
    await fireEvent.changeText(screen.getByLabelText("State"), "Maharashtra");
    await fireEvent.changeText(screen.getByLabelText("Pincode"), "440001");
    await fireEvent.press(screen.getByRole("checkbox", { name: "EV charging" }));
    await fireEvent.press(screen.getAllByRole("button", { name: "Add outlet" }).at(-1)!);

    expect(await screen.findByText("Outlet added")).toBeTruthy();
    expect(api.createEntity).not.toHaveBeenCalled();
    expect(api.create).toHaveBeenCalledWith({
      businessEntityId: "entity-1",
      name: "Ring Road Outlet · Nagpur",
      label: "Ring Road",
      omcBrand: "HPCL",
      address: "Plot 4, Ring Road",
      city: "Nagpur",
      state: "Maharashtra",
      pincode: "440001",
      latitude: null,
      longitude: null,
      hours: "Open · 24 hours",
      fuels: ["petrol", "diesel", "ev"],
      isOpen: true,
    });
  });

  it("adds the new entity first, and reuses it when the outlet save is retried", async () => {
    api.create
      .mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."))
      .mockImplementation((input) => Promise.resolve(makeOutlet({ id: "outlet-3", ...input })));
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Add outlet" }));
    await fireEvent.press(await screen.findByRole("radio", { name: "+ Add a new business entity" }));

    await fireEvent.changeText(screen.getByLabelText("Legal business name"), "New Fuels");
    await fireEvent.changeText(screen.getByLabelText("Entity PAN"), "abcde1234f");
    await fireEvent.changeText(screen.getByLabelText("Outlet name"), "Ring Road Outlet");
    await fireEvent.changeText(screen.getByLabelText("Short name"), "Ring Road");
    await fireEvent.changeText(screen.getByLabelText("Street address"), "Plot 4, Ring Road");
    await fireEvent.changeText(screen.getByLabelText("City"), "Nagpur");
    await fireEvent.changeText(screen.getByLabelText("State"), "Maharashtra");
    await fireEvent.changeText(screen.getByLabelText("Pincode"), "440001");
    const submit = () => fireEvent.press(screen.getAllByRole("button", { name: "Add outlet" }).at(-1)!);

    await submit();
    expect(await screen.findByText("Can't reach the server.")).toBeTruthy();
    expect(api.createEntity).toHaveBeenCalledWith({
      legalName: "New Fuels",
      entityType: "proprietorship",
      pan: "ABCDE1234F",
      gstin: null,
    });

    await submit();
    expect(await screen.findByText("Outlet added")).toBeTruthy();
    expect(api.createEntity).toHaveBeenCalledTimes(1);
    expect(api.create).toHaveBeenLastCalledWith(expect.objectContaining({ businessEntityId: "entity-2" }));
  });

  it("checks the form before sending and keeps short names unique", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Add outlet" }));
    await screen.findByLabelText("Outlet name");
    await fireEvent.changeText(screen.getByLabelText("Short name"), "city outlet");
    await fireEvent.changeText(screen.getByLabelText("Pincode"), "12345");

    await fireEvent.press(screen.getAllByRole("button", { name: "Add outlet" }).at(-1)!);

    expect(await screen.findByText("Another outlet already uses this short name.")).toBeTruthy();
    expect(screen.getByText("Enter a valid 6-digit Indian pincode.")).toBeTruthy();
    expect(api.create).not.toHaveBeenCalled();
  });

  it("edits an outlet with its details filled in, and shows the server's field message", async () => {
    api.update.mockRejectedValueOnce(
      new ApiClientError(409, "CONFLICT", "Some details need fixing.", {
        label: "Another outlet already uses this short name.",
      }),
    );
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    const highway = await cardOf("Highway Outlet · NH-48");
    await fireEvent.press(highway.getByRole("button", { name: "Edit" }));

    expect(await screen.findByDisplayValue("Km 42, NH-48")).toBeTruthy();
    expect(screen.getByRole("radio", { name: "BPCL" }).props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.changeText(screen.getByLabelText("City"), "Gurgaon");
    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Another outlet already uses this short name.")).toBeTruthy();
    // Placed under its field, not repeated as a message for the whole form.
    expect(screen.queryByText("Some details need fixing.")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Outlet updated")).toBeTruthy();
    expect(api.update).toHaveBeenLastCalledWith("outlet-2", expect.objectContaining({ city: "Gurgaon", isOpen: false }));
  });

  it("shows an error with a retry when the outlets cannot load", async () => {
    outlets.mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    expect(await screen.findByText("Can't reach the server.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("City Outlet · Pune")).toBeTruthy();
  });

  it("goes back to More", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Back to More" }));
    expect(router.navigate).toHaveBeenCalledWith("/more");
  });
});

describe("Outlets limited by role", () => {
  it("lets the outlet manager edit but not add outlets or see entities", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Outlet manager" });
    const city = await cardOf("City Outlet · Pune");
    expect(city.getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add outlet" })).toBeNull();

    await fireEvent.press(city.getByRole("button", { name: "Edit" }));
    expect(await screen.findByLabelText("Outlet name")).toBeTruthy();
    expect(screen.queryByText("Business entity")).toBeNull();
    expect(api.entities).not.toHaveBeenCalled();
  });

  it("gives the supervisor a read-only list", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Supervisor" });
    const city = await cardOf("City Outlet · Pune");
    expect(city.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(city.queryByRole("button", { name: "Documents" })).toBeNull();
    expect(city.getByRole("button", { name: "Availability" })).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("button", { name: "Add outlet" })).toBeNull();
    expect(docs.list).not.toHaveBeenCalled();
    expect(team.list).not.toHaveBeenCalled();
  });

  it("shows the accountant the entity but no actions beyond making an outlet active", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Accountant" });
    const city = await cardOf("City Outlet · Pune");
    expect(await city.findByText("Arjun Fuels Pvt Ltd (AAB•••234F)")).toBeTruthy();
    expect(city.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(city.queryByRole("button", { name: "Availability" })).toBeNull();
    expect(city.getByRole("button", { name: "Make active" })).toBeTruthy();
  });

  it("keeps the page from fuel attendants, as the web does", async () => {
    await renderSignedIn(<OutletsScreen />, { role: "Fuel attendant" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(screen.queryByText("City Outlet · Pune")).toBeNull();
  });
});
