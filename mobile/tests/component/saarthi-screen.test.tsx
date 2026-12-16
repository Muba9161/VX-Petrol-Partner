import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { listOutlets } from "@/features/outlets/api";
import { saarthiApi } from "@/features/saarthi/api";
import { SaarthiScreen } from "@/features/saarthi/screens/SaarthiScreen";
import type { SaarthiStatus } from "@/features/saarthi/schemas";
import { ApiClientError } from "@/lib/api/errors";
import { renderSignedIn } from "../helpers/app-harness";
import { makeOutlet } from "../helpers/fake-outlets";
import { makeSaarthiStatus } from "../helpers/fake-saarthi";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("@/features/saarthi/api", () => ({ saarthiApi: { status: jest.fn(), setVisibility: jest.fn() } }));

const api = saarthiApi as jest.Mocked<typeof saarthiApi>;

const CONDITIONS: SaarthiStatus["conditions"] = [
  { key: "org_active", label: "Business active", detail: "Your account is in good standing", ok: true },
  { key: "compliance_verified", label: "Documents verified", detail: "2 of 3 verified", ok: false },
  { key: "location_verified", label: "Location verified", detail: "Add map coordinates", ok: false },
];

const NOT_LIVE = makeSaarthiStatus({ conditions: CONDITIONS });
const LIVE = makeSaarthiStatus({
  eligible: true,
  visible: true,
  conditions: CONDITIONS.map((c) => ({ ...c, ok: true })),
  syncLogs: [
    { id: "s1", syncType: "availability_update", eligible: true, status: "delivered", createdAt: new Date(2026, 11, 16, 14, 5).toISOString() },
    { id: "s2", syncType: "eligibility_change", eligible: false, status: "failed", createdAt: new Date(2026, 11, 15, 9, 0).toISOString() },
  ],
});

beforeEach(() => {
  jest.clearAllMocks();
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1", label: "City Outlet" }),
  ]);
  api.status.mockResolvedValue(NOT_LIVE);
  api.setVisibility.mockResolvedValue({ id: "outlet-1", saarthiVisibilityEnabled: true });
});

describe("Saarthi listing", () => {
  it("explains what is left before the outlet is shared, with every condition", async () => {
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });

    expect(await screen.findByText("Not visible yet")).toBeTruthy();
    expect(screen.getByText("Not eligible yet")).toBeTruthy();
    expect(screen.getByText("2 conditions left before City Outlet is shared with Saarthi.")).toBeTruthy();
    const conditions = screen.getByLabelText("Eligibility conditions");
    expect(within(conditions).getByLabelText("Documents verified, not met. 2 of 3 verified")).toBeTruthy();
    expect(within(conditions).getByLabelText("Business active, met. Your account is in good standing")).toBeTruthy();
  });

  it("opens Documents and Outlets to fix what is missing", async () => {
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });

    await fireEvent.press(await screen.findByRole("button", { name: "Finish documents" }));
    expect(router.navigate).toHaveBeenCalledWith("/documents");
    await fireEvent.press(screen.getByRole("button", { name: "Add coordinates" }));
    expect(router.navigate).toHaveBeenCalledWith("/outlets");
  });

  it("shows the driver preview, marking a fuel with no report as Unknown", async () => {
    await renderSignedIn(<SaarthiScreen />, { role: "Outlet manager" });

    const preview = await screen.findByLabelText("Driver preview");
    expect(within(preview).getByText("City Outlet · Pune")).toBeTruthy();
    expect(within(preview).getByText("6:00 am – 10:00 pm · Open")).toBeTruthy();
    expect(within(preview).getByText("Available · 4 min ago")).toBeTruthy();
    expect(within(preview).getByText("Unknown · No update yet")).toBeTruthy();
    expect(within(preview).getByText("This is a preview. It is not shown on Saarthi until every condition is met.")).toBeTruthy();
  });

  it("says what is shared and what never is", async () => {
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });

    expect(await screen.findByLabelText("Shared with Saarthi: Location, Fuel types, Opening hours, Time-stamped availability")).toBeTruthy();
    expect(screen.getByLabelText("Never shared: Documents, Staff records, PAN or KYC")).toBeTruthy();
    expect(screen.getByText("Discovery numbers from Saarthi are never labelled as sales.")).toBeTruthy();
  });

  it("explains an empty sync history", async () => {
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });
    expect(await screen.findByText("No sync events yet")).toBeTruthy();
  });

  it("shows a live outlet with its sync history and no fixes or preview notice", async () => {
    api.status.mockResolvedValue(LIVE);
    await renderSignedIn(<SaarthiScreen />, { role: "General manager" });

    expect(await screen.findByText("Live on Saarthi")).toBeTruthy();
    expect(screen.getByText("Eligible")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Finish documents" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add coordinates" })).toBeNull();
    expect(screen.queryByText("This is a preview. It is not shown on Saarthi until every condition is met.")).toBeNull();

    const sync = screen.getByLabelText("Sync activity");
    expect(within(sync).getByText("Availability update · Eligible public payload")).toBeTruthy();
    expect(within(sync).getByText("16 December 2026 · 2:05 pm")).toBeTruthy();
    expect(within(sync).getByText("Delivered")).toBeTruthy();
    expect(within(sync).getByText("Eligibility change · Not eligible (withheld)")).toBeTruthy();
    expect(within(sync).getByText("Failed")).toBeTruthy();
  });

  it("keeps the preview notice while an eligible outlet is switched off", async () => {
    api.status.mockResolvedValue({ ...LIVE, visible: false });
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });
    expect(await screen.findByText("This is a preview. It is not shown on Saarthi until every condition is met.")).toBeTruthy();
  });

  it("switches the listing on and says so", async () => {
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });
    const toggle = await screen.findByRole("switch", { name: "Show this outlet on Saarthi" });
    api.status.mockResolvedValue({ ...NOT_LIVE, visible: true });

    await fireEvent.press(toggle);

    expect(api.setVisibility).toHaveBeenCalledWith("outlet-1", true);
    expect(await screen.findByText("Visibility switched on")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Show this outlet on Saarthi" }).props.accessibilityState).toMatchObject({ checked: true }),
    );
  });

  it("moves the switch back and says so when saving fails", async () => {
    api.setVisibility.mockRejectedValue(new ApiClientError(403, "FORBIDDEN", "You do not have permission for this outlet action."));
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });
    const toggle = await screen.findByRole("switch", { name: "Show this outlet on Saarthi" });
    api.status.mockReturnValue(new Promise(() => {}));

    await fireEvent.press(toggle);

    expect(await screen.findByText("Could not update visibility")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Show this outlet on Saarthi" }).props.accessibilityState).toMatchObject({ checked: false }),
    );
  });

  it.each(["Supervisor", "HR", "Accountant", "Fuel attendant"] as const)(
    "does not open for the %s, as on the web, and loads nothing",
    async (role) => {
      await renderSignedIn(<SaarthiScreen />, { role });
      expect(await screen.findByText("Your role can't open this")).toBeTruthy();
      expect(api.status).not.toHaveBeenCalled();
    },
  );

  it("shows no access when the server refuses", async () => {
    api.status.mockRejectedValue(new ApiClientError(403, "FORBIDDEN", "You do not have permission for this outlet action."));
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
  });

  it("offers a retry when loading fails", async () => {
    api.status.mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });

    expect(await screen.findByText("Can't reach the server.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Not visible yet")).toBeTruthy();
  });

  it("goes back to More", async () => {
    await renderSignedIn(<SaarthiScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Back to More" }));
    expect(router.navigate).toHaveBeenCalledWith("/more");
  });
});
