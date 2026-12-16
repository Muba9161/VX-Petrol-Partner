import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import SignedInHome from "../../app/(app)/index";
import { attendantApi } from "@/features/attendant/api";
import { documentsApi } from "@/features/documents/api";
import { listOutlets } from "@/features/outlets/api";
import { operationsApi } from "@/features/operations/api";
import { overviewApi } from "@/features/overview/api";
import { saarthiApi } from "@/features/saarthi/api";
import { teamApi } from "@/features/team/api";
import { renderSignedIn } from "../helpers/app-harness";
import { makeOutlet } from "../helpers/fake-outlets";
import { makeTeam } from "../helpers/fake-team";
import { makeSaarthiStatus } from "../helpers/fake-saarthi";

jest.mock("@/features/attendant/api", () => ({
  attendantApi: {
    availability: jest.fn(),
    checklist: jest.fn(),
    attendance: jest.fn(),
    leaves: jest.fn(),
  },
}));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/overview/api", () => ({
  overviewApi: { billingSummary: jest.fn() },
}));
jest.mock("@/features/operations/api", () => ({ operationsApi: { tickets: jest.fn() } }));
jest.mock("@/features/saarthi/api", () => ({ saarthiApi: { status: jest.fn() } }));
jest.mock("@/features/team/api", () => ({ teamApi: { list: jest.fn() } }));
jest.mock("@/features/documents/api", () => ({ documentsApi: { list: jest.fn() } }));

const api = attendantApi as jest.Mocked<typeof attendantApi>;
const saarthi = saarthiApi as jest.Mocked<typeof saarthiApi>;
const overview = overviewApi as jest.Mocked<typeof overviewApi>;
const documents = documentsApi as jest.Mocked<typeof documentsApi>;

beforeEach(() => {
  saarthi.status.mockResolvedValue(makeSaarthiStatus({ eligible: true, visible: true }));
  documents.list.mockResolvedValue([]);
  (operationsApi.tickets as jest.MockedFunction<typeof operationsApi.tickets>).mockResolvedValue([]);
  (teamApi.list as jest.MockedFunction<typeof teamApi.list>).mockResolvedValue(makeTeam());
  overview.billingSummary.mockResolvedValue({ subscription: { status: "active" }, invoices: [] });
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1", name: "City Outlet · Pune", label: "City Outlet", hours: "6:00 am – 10:00 pm", isOpen: true }),
  ]);
  api.availability.mockResolvedValue({
    outletId: "outlet-1",
    fuels: [{ fuelCode: "petrol", state: "available", ageMinutes: 4 }],
    logs: [],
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

  it("shows the Overview for the owner, as the web portal does", async () => {
    await renderSignedIn(<SignedInHome />, { role: "Owner" });
    expect(await screen.findByText("Overview")).toBeTruthy();
    expect(await screen.findByText("Live on Saarthi")).toBeTruthy();
  });

  it.each(["HR", "Accountant"] as const)("shows the Overview for %s", async (role) => {
    await renderSignedIn(<SignedInHome />, { role });
    expect(await screen.findByText("Overview")).toBeTruthy();
    expect(await screen.findByText("Live on Saarthi")).toBeTruthy();
    expect(api.availability).toHaveBeenCalledTimes(1);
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
