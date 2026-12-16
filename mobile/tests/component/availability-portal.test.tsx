import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { attendantApi } from "@/features/attendant/api";
import { AvailabilityScreen } from "@/features/attendant/screens/AvailabilityScreen";
import type { OutletAvailability } from "@/features/attendant/schemas";
import { listOutlets } from "@/features/outlets/api";
import { ApiClientError } from "@/lib/api/errors";
import { renderSignedIn } from "../helpers/app-harness";
import { makeAvailabilityLog } from "../helpers/fake-availability";
import { makeOutlet } from "../helpers/fake-outlets";

jest.mock("@/features/attendant/api", () => ({
  attendantApi: { availability: jest.fn(), setAvailability: jest.fn(), confirmAllAvailability: jest.fn() },
}));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));

const api = attendantApi as jest.Mocked<typeof attendantApi>;
const outlets = listOutlets as jest.MockedFunction<typeof listOutlets>;

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const LOGS = [
  makeAvailabilityLog({
    id: "l1",
    fuelCode: "diesel",
    newState: "limited",
    updateSource: "owner_portal",
    updatedByName: "Arjun R.",
    note: "Tanker at 6:00 pm",
    createdAt: minutesAgo(5),
  }),
  makeAvailabilityLog({ id: "l2", createdAt: minutesAgo(20) }),
];

const data = (logs = LOGS): OutletAvailability => ({
  outletId: "outlet-1",
  fuels: [
    { fuelCode: "petrol", state: "available", ageMinutes: 20 },
    { fuelCode: "diesel", state: "limited", ageMinutes: 5 },
  ],
  logs,
});

beforeEach(() => {
  outlets.mockResolvedValue([makeOutlet({ id: "outlet-1", label: "City Outlet" })]);
  api.availability.mockResolvedValue(data());
});

describe("availability for portal roles", () => {
  it("shows the web page's note, freshness key and history", async () => {
    await renderSignedIn(<AvailabilityScreen />, { role: "Owner" });

    expect(await screen.findByText("City Outlet · set what drivers will see. Your attendants can update it from the app too.")).toBeTruthy();
    expect(screen.getByLabelText("Optional status note")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm all unchanged" })).toBeTruthy();

    expect(screen.getByText("How freshness works")).toBeTruthy();
    expect(screen.getByText("No recent update. Never shown as available.")).toBeTruthy();

    const history = screen.getByLabelText("Recent updates");
    expect(within(history).getByText("Diesel set to Limited")).toBeTruthy();
    expect(within(history).getByText("by Arjun R. · Owner portal · Tanker at 6:00 pm\n5 min ago")).toBeTruthy();
    expect(within(history).getByText("by Vikram J. · Attendant app\n20 min ago")).toBeTruthy();
  });

  it("explains an empty history", async () => {
    api.availability.mockResolvedValue(data([]));
    await renderSignedIn(<AvailabilityScreen />, { role: "Outlet manager" });

    expect(await screen.findByText("No updates yet")).toBeTruthy();
    expect(screen.getByText("Updates from you and your team will appear here.")).toBeTruthy();
  });

  it("sends the note with the next change only, from the owner portal", async () => {
    api.setAvailability.mockResolvedValue(data());
    await renderSignedIn(<AvailabilityScreen />, { role: "Supervisor" });

    await fireEvent.changeText(await screen.findByLabelText("Optional status note"), "  Tanker at 6:00 pm  ");
    await fireEvent.press(screen.getByRole("radio", { name: "Petrol, Limited" }));

    await waitFor(() =>
      expect(api.setAvailability).toHaveBeenCalledWith("outlet-1", {
        fuelCode: "petrol",
        state: "limited",
        note: "Tanker at 6:00 pm",
        source: "owner_portal",
      }),
    );
    expect(await screen.findByText("Saved · Saarthi cache refreshed", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByLabelText("Optional status note").props.value).toBe("");
  });

  it("keeps the note when saving fails, so it can be sent again", async () => {
    api.setAvailability.mockRejectedValue(new ApiClientError(400, "VALIDATION_ERROR", "Note must be 140 characters or fewer."));
    await renderSignedIn(<AvailabilityScreen />, { role: "Owner" });

    await fireEvent.changeText(await screen.findByLabelText("Optional status note"), "Tanker late");
    await fireEvent.press(screen.getByRole("radio", { name: "Diesel, Unavailable" }));

    expect(await screen.findByText("Note must be 140 characters or fewer.", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByLabelText("Optional status note").props.value).toBe("Tanker late");
  });

  it("limits the note to what the server accepts", async () => {
    await renderSignedIn(<AvailabilityScreen />, { role: "Owner" });
    expect((await screen.findByLabelText("Optional status note")).props.maxLength).toBe(140);
  });

  it("confirms all unchanged from the owner portal", async () => {
    api.confirmAllAvailability.mockResolvedValue(data());
    await renderSignedIn(<AvailabilityScreen />, { role: "General manager" });

    await fireEvent.press(await screen.findByRole("button", { name: "Confirm all unchanged" }));

    await waitFor(() => expect(api.confirmAllAvailability).toHaveBeenCalledWith("outlet-1", "owner_portal"));
    expect(await screen.findByText("Updated just now · fresh", { includeHiddenElements: true })).toBeTruthy();
  });

  it("shows the newest history after a change", async () => {
    const newer = makeAvailabilityLog({ id: "l0", fuelCode: "petrol", newState: "unavailable", updateSource: "owner_portal", updatedByName: "Arjun R." });
    api.setAvailability.mockResolvedValue(data([newer, ...LOGS]));
    await renderSignedIn(<AvailabilityScreen />, { role: "Owner" });

    await fireEvent.press(await screen.findByRole("radio", { name: "Petrol, Unavailable" }));

    expect(await screen.findByText("Petrol set to Unavailable")).toBeTruthy();
  });
});

describe("availability for floor staff", () => {
  it("keeps the attendant app's simpler screen", async () => {
    await renderSignedIn(<AvailabilityScreen />, { role: "Fuel attendant" });

    expect(await screen.findByRole("button", { name: "Nothing changed — confirm all" })).toBeTruthy();
    expect(screen.queryByLabelText("Optional status note")).toBeNull();
    expect(screen.queryByText("How freshness works")).toBeNull();
    expect(screen.queryByText("Recent updates")).toBeNull();
  });
});
