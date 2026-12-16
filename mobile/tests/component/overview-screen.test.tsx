import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { attendantApi } from "@/features/attendant/api";
import { documentsApi } from "@/features/documents/api";
import { operationsApi } from "@/features/operations/api";
import { OperationsScreen } from "@/features/operations/screens/OperationsScreen";
import { listOutlets } from "@/features/outlets/api";
import { overviewApi } from "@/features/overview/api";
import { OverviewScreen } from "@/features/overview/screens/OverviewScreen";
import { saarthiApi } from "@/features/saarthi/api";
import type { SaarthiStatus } from "@/features/saarthi/schemas";
import { teamApi } from "@/features/team/api";
import { ApiClientError } from "@/lib/api/errors";
import { renderSignedIn } from "../helpers/app-harness";
import { makeTicket } from "../helpers/fake-operations";
import { makeOutlet } from "../helpers/fake-outlets";
import { makeDocument } from "../helpers/fake-documents";
import { makeSaarthiStatus } from "../helpers/fake-saarthi";
import { makeMember, makeTeam } from "../helpers/fake-team";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("@/features/attendant/api", () => ({
  attendantApi: { availability: jest.fn(), attendance: jest.fn() },
}));
jest.mock("@/features/overview/api", () => ({
  overviewApi: { billingSummary: jest.fn() },
}));
jest.mock("@/features/operations/api", () => ({ operationsApi: { tickets: jest.fn(), equipment: jest.fn() } }));
jest.mock("@/features/saarthi/api", () => ({ saarthiApi: { status: jest.fn(), setVisibility: jest.fn() } }));
jest.mock("@/features/team/api", () => ({ teamApi: { list: jest.fn() } }));
jest.mock("@/features/documents/api", () => ({
  documentsApi: { list: jest.fn(), requestUpload: jest.fn(), confirmUpload: jest.fn() },
}));
jest.mock("@/features/documents/pickers", () => ({ pickDocument: jest.fn() }));

const attendant = attendantApi as jest.Mocked<typeof attendantApi>;
const overview = overviewApi as jest.Mocked<typeof overviewApi>;
const operations = operationsApi as jest.Mocked<typeof operationsApi>;
const saarthi = saarthiApi as jest.Mocked<typeof saarthiApi>;
const documents = documentsApi as jest.Mocked<typeof documentsApi>;
const team = teamApi as jest.Mocked<typeof teamApi>;

const CONDITIONS: SaarthiStatus["conditions"] = [
  { key: "org_active", label: "Business active", detail: "Your account is in good standing", ok: true },
  { key: "subscription_active", label: "Plan active", detail: "No active plan", ok: false },
  { key: "compliance_verified", label: "Documents verified", detail: "2 of 3 verified", ok: false },
];

/** An expiry a whole number of days from now, minus a minute so it rounds up to exactly `days`. */
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000 - 60_000).toISOString();

const SAARTHI: SaarthiStatus = makeSaarthiStatus({ conditions: CONDITIONS });

beforeEach(() => {
  jest.clearAllMocks();
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1", name: "City Outlet · Pune", label: "City Outlet", hours: "Open · 24 hours", isOpen: true }),
  ]);
  attendant.availability.mockResolvedValue({
    outletId: "outlet-1",
    fuels: [
      { fuelCode: "petrol", state: "available", ageMinutes: 4 },
      { fuelCode: "diesel", state: "unknown", ageMinutes: null },
    ],
    logs: [],
  });
  attendant.attendance.mockResolvedValue({
    activeLog: null,
    logs: [
      { id: "l1", userId: "u-vikram", userName: "Vikram J.", dayLabel: "16 December 2026", clockInLabel: "1:58 pm", clockOutLabel: null, clockOutAt: null, durationLabel: "" },
      { id: "l2", userId: "u-anita", userName: "Anita M.", dayLabel: "15 December 2026", clockInLabel: "6:00 am", clockOutLabel: "2:00 pm", clockOutAt: "2026-12-15T08:30:00.000Z", durationLabel: "8h" },
    ],
  });
  saarthi.status.mockResolvedValue(SAARTHI);
  saarthi.setVisibility.mockResolvedValue({ id: "outlet-1", saarthiVisibilityEnabled: true });
  documents.list.mockResolvedValue([
    makeDocument({ id: "d1", title: "PESO licence", status: "verified", expiresAt: inDays(20) }),
    makeDocument({ id: "d2", title: "Trade licence", status: "rejected", rejectionReason: "The copy is blurred" }),
    makeDocument({ id: "d3", title: "Fire NOC", status: "missing" }),
  ]);
  operations.tickets.mockResolvedValue([
    makeTicket({ id: "t1", title: "Nozzle 3 leaking", priority: "high", equipmentId: "e2", equipmentName: "Dispenser 2" }),
  ]);
  operations.equipment.mockResolvedValue([]);
  team.list.mockResolvedValue(
    makeTeam({
      members: [
        makeMember({ id: "m1", userId: "u-vikram", name: "Vikram J.", role: "Fuel attendant" }),
        makeMember({ id: "m2", userId: "u-anita", name: "Anita M.", role: "Supervisor" }),
        makeMember({ id: "m3", userId: "user-1", name: "Arjun R.", role: "Owner", outletId: null }),
      ],
    }),
  );
  overview.billingSummary.mockResolvedValue({
    subscription: { status: "active" },
    invoices: [{ id: "i1", status: "issued", totalPaise: 176_900 }],
  });
});

describe("Overview for the owner", () => {
  it("greets the owner and shows the billing notice", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    expect(await screen.findByText(/, Arjun$/)).toBeTruthy();
    expect(await screen.findByText("Billing notice: ₹1,769 due across 1 invoice.")).toBeTruthy();
  });

  it("shows verification progress and the documents that need attention", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    expect(await screen.findByText("2 documents need attention")).toBeTruthy();
    expect(screen.getByLabelText("1 of 3 documents verified")).toBeTruthy();
    expect(screen.getByText("Trade licence")).toBeTruthy();
    expect(screen.getByText("The copy is blurred")).toBeTruthy();
    expect(screen.getByText("Rejected")).toBeTruthy();
    expect(screen.getByText("Not uploaded")).toBeTruthy();
  });

  it("shows the Saarthi status and fuel, never showing unknown as available", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    expect(await screen.findByText("Not eligible yet")).toBeTruthy();
    expect(screen.getByText("2 conditions left before this outlet is shared with Saarthi.")).toBeTruthy();
    expect(await screen.findByText("What drivers will see")).toBeTruthy();
    expect(screen.getByText("Available")).toBeTruthy();
    expect(screen.getByText("Unknown")).toBeTruthy();
    expect(screen.getByText("No update yet")).toBeTruthy();
  });

  it("counts only open shifts, out of the staff at this outlet", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    expect(await screen.findByLabelText("1 person on shift of 2 staff")).toBeTruthy();
    expect(screen.getByText("Vikram J.")).toBeTruthy();
    expect(screen.getByText("In since 1:58 pm")).toBeTruthy();
    expect(screen.queryByText("Anita M.")).toBeNull();
  });

  it("lists renewals, then maintenance tickets on the second tab", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    expect(await screen.findByText("Document renewals")).toBeTruthy();
    expect(await screen.findByText("PESO licence")).toBeTruthy();
    await fireEvent.press(screen.getByRole("tab", { name: "Maintenance" }));
    expect(await screen.findByText("Nozzle 3 leaking")).toBeTruthy();
    expect(screen.getByText("Dispenser 2 · Reported by Vikram J.")).toBeTruthy();
    expect(screen.getByText("Open")).toBeTruthy();
  });

  it("folds the Saarthi conditions away until asked", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    const toggle = await screen.findByRole("button", { name: "1 of 3 conditions met" });
    expect(screen.queryByText("Plan active")).toBeNull();

    await fireEvent.press(toggle);
    expect(screen.getByText("Plan active")).toBeTruthy();
    expect(screen.getByLabelText("Plan active, not met. No active plan")).toBeTruthy();
    expect(screen.getByLabelText("Business active, met. Your account is in good standing")).toBeTruthy();
  });

  it("switches Saarthi visibility on and keeps it on once saved", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    const toggle = await screen.findByRole("switch", { name: "Show this outlet on Saarthi" });
    saarthi.status.mockResolvedValue({ ...SAARTHI, visible: true });

    await fireEvent.press(toggle);

    expect(saarthi.setVisibility).toHaveBeenCalledWith("outlet-1", true);
    expect(await screen.findByText("Visibility switched on")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Show this outlet on Saarthi" }).props.accessibilityState).toMatchObject({
        checked: true,
      }),
    );
  });

  it("moves the switch at once while saving", async () => {
    saarthi.setVisibility.mockReturnValue(new Promise(() => {}));
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });

    await fireEvent.press(await screen.findByRole("switch", { name: "Show this outlet on Saarthi" }));

    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Show this outlet on Saarthi" }).props.accessibilityState).toMatchObject({
        checked: true,
        disabled: true,
      }),
    );
  });

  it("moves the switch back and says so when saving fails", async () => {
    saarthi.setVisibility.mockRejectedValue(
      new ApiClientError(403, "FORBIDDEN", "You do not have permission for this outlet action."),
    );
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    const toggle = await screen.findByRole("switch", { name: "Show this outlet on Saarthi" });
    // The reload after a failed save never returns, so only the rollback can move the switch back.
    saarthi.status.mockReturnValue(new Promise(() => {}));

    await fireEvent.press(toggle);

    expect(await screen.findByText("Could not update visibility")).toBeTruthy();
    expect(screen.getByText("You do not have permission for this outlet action.")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("switch", { name: "Show this outlet on Saarthi" }).props.accessibilityState).toMatchObject({
        checked: false,
      }),
    );
  });

  it("opens the availability screen to update fuel", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Update availability" }));
    expect(router.navigate).toHaveBeenCalledWith("/availability");
  });

  it("opens the full checklist from the verification card", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Open checklist" }));
    expect(router.navigate).toHaveBeenCalledWith("/documents");
  });

  it("offers upload only on documents the owner has to fix, and opens the upload sheet", async () => {
    documents.list.mockResolvedValue([
      makeDocument({ id: "d2", title: "Trade licence", status: "rejected" }),
      makeDocument({ id: "d5", title: "OMC letter", status: "manual_review" }),
      makeDocument({ id: "d3", title: "Fire NOC", status: "missing" }),
    ]);
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    await screen.findByText("3 documents need attention");
    expect(screen.getByText("OMC letter")).toBeTruthy();
    const uploads = screen.getAllByRole("button", { name: "Upload" });
    expect(uploads).toHaveLength(2);

    await fireEvent.press(uploads[0]!);
    expect(await screen.findByText("Upload Trade licence")).toBeTruthy();
  });

  it("keeps the other cards when one fails, and retries that one", async () => {
    documents.list.mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });

    expect(await screen.findAllByText("Can't reach the server.")).not.toHaveLength(0);
    expect(await screen.findByText("What drivers will see")).toBeTruthy();

    const retry = screen.getAllByRole("button", { name: "Try again" })[0]!;
    await fireEvent.press(retry);
    expect(await screen.findByText("2 documents need attention")).toBeTruthy();
  });

  it("shows the all-clear and the next renewal when every document is verified", async () => {
    documents.list.mockResolvedValue([
      makeDocument({ id: "d1", title: "PESO licence", status: "verified", expiresAt: inDays(90) }),
    ]);
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    expect(await screen.findByText("All documents verified")).toBeTruthy();
    expect(screen.getByText("Next renewal: PESO licence in 90 days. Reminders are on.")).toBeTruthy();
  });

  it("says when nobody is on shift and there are no tickets", async () => {
    attendant.attendance.mockResolvedValue({ activeLog: null, logs: [] });
    operations.tickets.mockResolvedValue([]);
    await renderSignedIn(<OverviewScreen />, { role: "Owner" });
    expect(await screen.findByText("Nobody has clocked in at this outlet yet.")).toBeTruthy();
    await fireEvent.press(await screen.findByRole("tab", { name: "Maintenance" }));
    expect(await screen.findByText("No maintenance tickets for this outlet.")).toBeTruthy();
  });
});

describe("Overview and Operations together", () => {
  it("share one full copy of the tickets, so Operations keeps each ticket's priority", async () => {
    await renderSignedIn(
      <>
        <OverviewScreen />
        <OperationsScreen />
      </>,
      { role: "Owner" },
    );

    expect(await screen.findByText("High · Dispenser 2 · by Vikram J.")).toBeTruthy();
    // The Overview's "Coming up" tabs come first; Operations has its own Maintenance tab.
    await fireEvent.press((await screen.findAllByRole("tab", { name: "Maintenance" }))[0]!);
    expect(await screen.findByText("Dispenser 2 · Reported by Vikram J.")).toBeTruthy();
    expect(operations.tickets).toHaveBeenCalledTimes(1);
  });
});

describe("Overview limited by role", () => {
  it("shows a supervisor no documents, billing or visibility switch", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Supervisor" });

    expect(await screen.findByText("What drivers will see")).toBeTruthy();
    expect(await screen.findByText("Currently off. The owner or a manager can change this.")).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(await screen.findByLabelText("1 person on shift")).toBeTruthy();
    expect(screen.getByText("Maintenance tickets")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Renewals" })).toBeNull();

    expect(documents.list).not.toHaveBeenCalled();
    expect(overview.billingSummary).not.toHaveBeenCalled();
    expect(team.list).not.toHaveBeenCalled();
  });

  it("shows the accountant billing, Saarthi and fuel, without staff or operations", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "Accountant" });

    expect(await screen.findByText("Billing notice: ₹1,769 due across 1 invoice.")).toBeTruthy();
    expect(await screen.findByText("Not eligible yet")).toBeTruthy();
    expect(await screen.findByText("What drivers will see")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Update availability" })).toBeNull();
    expect(screen.queryByText("On shift now")).toBeNull();
    expect(screen.queryByText("Coming up")).toBeNull();
    expect(attendant.attendance).not.toHaveBeenCalled();
    expect(operations.tickets).not.toHaveBeenCalled();
  });

  it("shows HR who is on shift out of the team, but no fuel button or tickets", async () => {
    await renderSignedIn(<OverviewScreen />, { role: "HR" });

    expect(await screen.findByLabelText("1 person on shift of 2 staff")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Update availability" })).toBeNull();
    expect(screen.queryByText("Coming up")).toBeNull();
    expect(screen.queryByText(/^Billing notice/)).toBeNull();
  });

  it.each(["Owner", "General manager", "Outlet manager", "Supervisor", "HR", "Accountant"] as const)(
    "shows the %s only the outlet in the header, as they do not clock in here",
    async (role) => {
      await renderSignedIn(<OverviewScreen />, { role });
      expect(await screen.findByRole("button", { name: "Arjun R., City Outlet" })).toBeTruthy();
    },
  );
});
