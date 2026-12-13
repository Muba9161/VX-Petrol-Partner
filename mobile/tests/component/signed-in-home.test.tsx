import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import SignedInHome from "../../app/(app)/index";
import { attendantApi } from "@/features/attendant/api";
import { listOutlets } from "@/features/outlets/api";
import { renderSignedIn } from "../helpers/app-harness";

jest.mock("@/features/attendant/api", () => ({
  attendantApi: {
    availability: jest.fn(),
    checklist: jest.fn(),
    attendance: jest.fn(),
    leaves: jest.fn(),
  },
}));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));

const api = attendantApi as jest.Mocked<typeof attendantApi>;

beforeEach(() => {
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    { id: "outlet-1", name: "City Outlet · Pune", label: "City Outlet", hours: "6:00 am – 10:00 pm", isOpen: true },
  ]);
  api.availability.mockResolvedValue({
    outletId: "outlet-1",
    fuels: [{ fuelCode: "petrol", state: "available", ageMinutes: 4 }],
  });
  api.attendance.mockResolvedValue({ activeLog: null, logs: [] });
  api.leaves.mockResolvedValue([]);
});

/**
 * Regression: right after sign-in the app showed a blank screen because the home route redirected
 * to the first screen and the redirect never ran. The home route now shows that screen itself.
 */
describe("home route after sign-in", () => {
  it("shows availability for floor staff straight away", async () => {
    await renderSignedIn(<SignedInHome />, { role: "Fuel attendant" });
    expect(await screen.findByText("Fuel availability")).toBeTruthy();
    expect(await screen.findByText("Petrol")).toBeTruthy();
  });

  it("shows attendance for HR", async () => {
    await renderSignedIn(<SignedInHome />, { role: "HR" });
    expect(await screen.findByText("Attendance")).toBeTruthy();
    expect(api.availability).not.toHaveBeenCalled();
  });

  it("shows the account page for the accountant", async () => {
    await renderSignedIn(<SignedInHome />, { role: "Accountant" });
    expect(await screen.findByText("Arjun R.")).toBeTruthy();
  });

  it("shows the fingerprint offer first, then the first screen once it is answered", async () => {
    await renderSignedIn(<SignedInHome />, { role: "Fuel attendant", offerFingerprint: true });

    expect(await screen.findByText("Sign in with your fingerprint")).toBeTruthy();
    expect(api.availability).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Not now" }));

    await waitFor(() => expect(screen.getByText("Fuel availability")).toBeTruthy());
    expect(screen.queryByText("Sign in with your fingerprint")).toBeNull();
  });
});
