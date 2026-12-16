import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { AttendanceScreen } from "@/features/attendant/screens/AttendanceScreen";
import { AvailabilityScreen } from "@/features/attendant/screens/AvailabilityScreen";
import { ChecklistScreen } from "@/features/attendant/screens/ChecklistScreen";
import { attendantApi } from "@/features/attendant/api";
import { listOutlets } from "@/features/outlets/api";
import { ApiClientError } from "@/lib/api/errors";
import { renderSignedIn } from "../helpers/app-harness";
import { makeOutlet } from "../helpers/fake-outlets";

jest.mock("@/features/attendant/api", () => ({
  attendantApi: {
    availability: jest.fn(),
    setAvailability: jest.fn(),
    confirmAllAvailability: jest.fn(),
    checklist: jest.fn(),
    saveChecklist: jest.fn(),
    attendance: jest.fn(),
    clockIn: jest.fn(),
    clockOut: jest.fn(),
    leaves: jest.fn(),
    requestLeave: jest.fn(),
  },
}));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));

const api = attendantApi as jest.Mocked<typeof attendantApi>;
const outlets = listOutlets as jest.MockedFunction<typeof listOutlets>;

const HIGHWAY = makeOutlet({ id: "outlet-1", name: "Highway Outlet · NH-48", label: "Highway Outlet", hours: "Open 24 hours", isOpen: true });
const CITY = makeOutlet({ id: "outlet-2", name: "City Outlet · Pune", label: "City Outlet", hours: "6:00 am – 10:00 pm", isOpen: true });

beforeEach(() => {
  outlets.mockResolvedValue([HIGHWAY]);
});

describe("availability screen", () => {
  const fuels = (petrol: "available" | "unknown", age: number | null) => ({
    outletId: "outlet-1",
    fuels: [
      { fuelCode: "petrol" as const, state: petrol, ageMinutes: age },
      { fuelCode: "diesel" as const, state: "unknown" as const, ageMinutes: null },
    ],
    logs: [],
  });

  it("shows each fuel with its freshness and never selects an unreported one", async () => {
    api.availability.mockResolvedValue(fuels("available", 4));
    await renderSignedIn(<AvailabilityScreen />);

    expect(await screen.findByText("Petrol")).toBeTruthy();
    expect(screen.getByText("4 min ago")).toBeTruthy();
    expect(screen.getByText("No update yet")).toBeTruthy();

    const selected = screen.getAllByRole("radio", { checked: true });
    expect(selected).toHaveLength(1);
    expect(selected[0]!.props.accessibilityLabel).toBe("Petrol, Available");
    expect(screen.getByRole("radio", { name: "Diesel, Available" }).props.accessibilityState).toMatchObject({ checked: false });
  });

  it("saves a choice and confirms it with the wording from the design system", async () => {
    api.availability.mockResolvedValue(fuels("unknown", null));
    api.setAvailability.mockResolvedValue(fuels("available", 0));
    await renderSignedIn(<AvailabilityScreen />);

    await fireEvent.press(await screen.findByRole("radio", { name: "Petrol, Available" }));

    await waitFor(() =>
      expect(api.setAvailability).toHaveBeenCalledWith("outlet-1", {
        fuelCode: "petrol",
        state: "available",
        note: null,
        source: "attendant_app",
      }),
    );
    expect(await screen.findByText("Petrol set to available", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText("Saved just now · visible to your manager", { includeHiddenElements: true })).toBeTruthy();
  });

  it("tells the person when saving fails", async () => {
    api.availability.mockResolvedValue(fuels("unknown", null));
    api.setAvailability.mockRejectedValue(new ApiClientError(403, "FORBIDDEN", "You do not have permission for this outlet action."));
    await renderSignedIn(<AvailabilityScreen />);

    await fireEvent.press(await screen.findByRole("radio", { name: "Petrol, Limited" }));

    expect(await screen.findByText("Update failed", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText("You do not have permission for this outlet action.", { includeHiddenElements: true })).toBeTruthy();
  });

  it("only offers 'confirm all' once something has been reported", async () => {
    api.availability.mockResolvedValue({ outletId: "outlet-1", fuels: fuels("unknown", null).fuels, logs: [] });
    await renderSignedIn(<AvailabilityScreen />);

    const button = await screen.findByRole("button", { name: "Nothing changed — confirm all" });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it("confirms all known fuels", async () => {
    api.availability.mockResolvedValue(fuels("available", 30));
    api.confirmAllAvailability.mockResolvedValue(fuels("available", 0));
    await renderSignedIn(<AvailabilityScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Nothing changed — confirm all" }));

    await waitFor(() => expect(api.confirmAllAvailability).toHaveBeenCalledWith("outlet-1", "attendant_app"));
    expect(await screen.findByText("All known fuels confirmed", { includeHiddenElements: true })).toBeTruthy();
  });

  it("offers a retry when loading fails", async () => {
    api.availability.mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    api.availability.mockResolvedValue(fuels("available", 4));
    await renderSignedIn(<AvailabilityScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Petrol")).toBeTruthy();
  });

  it("explains when no outlet is assigned", async () => {
    outlets.mockResolvedValue([]);
    await renderSignedIn(<AvailabilityScreen />);
    expect(await screen.findByText("No outlet assigned")).toBeTruthy();
    expect(api.availability).not.toHaveBeenCalled();
  });

  it("blocks roles that cannot update availability", async () => {
    await renderSignedIn(<AvailabilityScreen />, { role: "Accountant" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(api.availability).not.toHaveBeenCalled();
  });

  it("lets a person with two outlets switch between them", async () => {
    outlets.mockResolvedValue([HIGHWAY, CITY]);
    api.availability.mockResolvedValue(fuels("available", 4));
    await renderSignedIn(<AvailabilityScreen />);

    await screen.findByText("Petrol");
    await fireEvent.press(screen.getByRole("tab", { name: "City Outlet" }));

    await waitFor(() => expect(api.availability).toHaveBeenCalledWith("outlet-2"));
  });
});

describe("checklist screen", () => {
  const item = (id: string, checked: boolean) => ({
    id,
    label: `Task ${id}`,
    category: "Opening",
    checked,
    checkedAt: checked ? "2026-12-14T00:30:00.000Z" : null,
  });
  const list = (checks: boolean[], submittedAt: string | null = null) => ({
    items: checks.map((checked, i) => item(String(i + 1), checked)),
    submittedAt,
  });

  it("shows progress and what is left to do", async () => {
    api.checklist.mockResolvedValue(list([true, false, false]));
    await renderSignedIn(<ChecklistScreen />);

    expect(await screen.findByText("1 of 3 done")).toBeTruthy();
    expect(screen.getByText("2 to go")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Finish 2 more to submit" }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it("ticks an item straight away and saves the whole list", async () => {
    api.checklist.mockResolvedValue(list([false, false]));
    api.saveChecklist.mockResolvedValue(list([true, false]));
    await renderSignedIn(<ChecklistScreen />);

    await fireEvent.press(await screen.findByRole("checkbox", { name: "Task 1" }));

    expect(await screen.findByText("1 of 2 done")).toBeTruthy();
    await waitFor(() => expect(api.saveChecklist).toHaveBeenCalled());
    const [outletId, items, submit] = api.saveChecklist.mock.calls[0]!;
    expect(outletId).toBe("outlet-1");
    expect(items.find((i) => i.id === "1")?.checked).toBe(true);
    expect(submit).toBe(false);
  });

  it("puts the tick back and says so when saving fails", async () => {
    api.checklist.mockResolvedValue(list([false, false]));
    api.saveChecklist.mockRejectedValue(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    await renderSignedIn(<ChecklistScreen />);

    await fireEvent.press(await screen.findByRole("checkbox", { name: "Task 1" }));

    expect(await screen.findByText("Save failed", { includeHiddenElements: true })).toBeTruthy();
    await waitFor(() => expect(screen.getByText("0 of 2 done")).toBeTruthy());
  });

  it("submits once everything is ticked and then locks the list", async () => {
    api.checklist.mockResolvedValue(list([true, true]));
    api.saveChecklist.mockResolvedValue(list([true, true], "2026-12-14T01:00:00.000Z"));
    await renderSignedIn(<ChecklistScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Submit checklist" }));

    await waitFor(() => expect(api.saveChecklist).toHaveBeenCalledWith("outlet-1", expect.any(Array), true));
    expect(await screen.findByText("Checklist submitted for today")).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: "Task 1" }).props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByText("Submitted today")).toBeTruthy();
  });

  it("explains an empty checklist", async () => {
    api.checklist.mockResolvedValue(list([]));
    await renderSignedIn(<ChecklistScreen />);
    expect(await screen.findByText("No checklist today")).toBeTruthy();
  });

  it.each(["HR", "Owner", "General manager"] as const)("is not available to %s", async (role) => {
    await renderSignedIn(<ChecklistScreen />, { role });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(api.checklist).not.toHaveBeenCalled();
  });
});

describe("attendance screen", () => {
  const offShift = {
    activeLog: null,
    logs: [
      { id: "l1", userId: "user-1", userName: "Arjun R.", dayLabel: "Yesterday", clockInLabel: "6:02 am", clockOutLabel: "2:05 pm", clockOutAt: "2026-12-13T08:35:00.000Z", durationLabel: "8h 3m" },
    ],
  };
  const onShift = { activeLog: { id: "l2", clockInLabel: "6:02 am" }, logs: [] };

  beforeEach(() => {
    api.leaves.mockResolvedValue([]);
  });

  it("shows an off-shift person and the recent shifts", async () => {
    api.attendance.mockResolvedValue(offShift);
    await renderSignedIn(<AttendanceScreen />);

    expect(await screen.findByText("Not clocked in")).toBeTruthy();
    expect(screen.getByText("Off shift")).toBeTruthy();
    expect(screen.getByText("Yesterday")).toBeTruthy();
    expect(screen.getByText("6:02 am – 2:05 pm")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Clock in" })).toBeTruthy();
  });

  it("clocks in and says when", async () => {
    api.attendance.mockResolvedValue(offShift);
    api.clockIn.mockResolvedValue({ id: "l2", clockInLabel: "6:02 am" });
    await renderSignedIn(<AttendanceScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Clock in" }));

    await waitFor(() => expect(api.clockIn).toHaveBeenCalledWith("outlet-1"));
    expect(await screen.findByText("Clocked in", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText("6:02 am · Highway Outlet", { includeHiddenElements: true })).toBeTruthy();
  });

  it("shows an on-shift person and clocks out", async () => {
    api.attendance.mockResolvedValue(onShift);
    api.clockOut.mockResolvedValue({ id: "l2", durationLabel: "8h 3m" });
    await renderSignedIn(<AttendanceScreen />);

    expect(await screen.findByText("In at 6:02 am")).toBeTruthy();
    expect(screen.getByText("On shift")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Clock out" }));

    await waitFor(() => expect(api.clockOut).toHaveBeenCalledWith("outlet-1"));
    expect(await screen.findByText("Clocked out", { includeHiddenElements: true })).toBeTruthy();
  });

  it("reports a failed clock-in", async () => {
    api.attendance.mockResolvedValue(offShift);
    api.clockIn.mockRejectedValue(new ApiClientError(409, "CONFLICT", "You are already clocked in."));
    await renderSignedIn(<AttendanceScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Clock in" }));

    expect(await screen.findByText("Attendance update failed", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText("You are already clocked in.", { includeHiddenElements: true })).toBeTruthy();
  });

  it("lists leave requests with their status", async () => {
    api.attendance.mockResolvedValue(offShift);
    api.leaves.mockResolvedValue([
      { id: "v1", leaveType: "sick", startDate: "2026-12-20", endDate: "2026-12-21", status: "pending" },
      { id: "v2", leaveType: "casual", startDate: "2026-12-01", endDate: "2026-12-01", status: "approved" },
    ]);
    await renderSignedIn(<AttendanceScreen />);

    expect(await screen.findByText("Sick")).toBeTruthy();
    expect(screen.getByText("20 December 2026 to 21 December 2026")).toBeTruthy();
    expect(screen.getByText("Pending")).toBeTruthy();
    expect(screen.getByText("Approved")).toBeTruthy();
  });

  it("asks for a reason before sending a leave request", async () => {
    api.attendance.mockResolvedValue(offShift);
    await renderSignedIn(<AttendanceScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Request leave" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Send request" }));

    expect(await screen.findByText("Enter a brief reason.")).toBeTruthy();
    expect(api.requestLeave).not.toHaveBeenCalled();
  });

  it("sends a leave request for the chosen type and dates", async () => {
    api.attendance.mockResolvedValue(offShift);
    api.requestLeave.mockResolvedValue({ id: "v3", leaveType: "sick", startDate: "2026-12-14", endDate: "2026-12-14", status: "pending" });
    await renderSignedIn(<AttendanceScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Request leave" }));
    await fireEvent.press(await screen.findByRole("tab", { name: "Sick" }));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Fever since last night");
    await fireEvent.press(screen.getByRole("button", { name: "Send request" }));

    await waitFor(() => expect(api.requestLeave).toHaveBeenCalled());
    const [outletId, request] = api.requestLeave.mock.calls[0]!;
    expect(outletId).toBe("outlet-1");
    expect(request).toMatchObject({ leaveType: "sick", reason: "Fever since last night" });
    expect(request.endDate >= request.startDate).toBe(true);
    expect(await screen.findByText("Leave requested", { includeHiddenElements: true })).toBeTruthy();
  });

  it("shows the server's message inside the sheet when the request is refused", async () => {
    api.attendance.mockResolvedValue(offShift);
    api.requestLeave.mockRejectedValue(new ApiClientError(400, "VALIDATION_ERROR", "End date must be on or after start date."));
    await renderSignedIn(<AttendanceScreen />);

    await fireEvent.press(await screen.findByRole("button", { name: "Request leave" }));
    await fireEvent.changeText(screen.getByLabelText("Reason"), "Family function");
    await fireEvent.press(screen.getByRole("button", { name: "Send request" }));

    expect(await screen.findByText("End date must be on or after start date.")).toBeTruthy();
  });

  it.each(["Accountant", "Owner", "General manager"] as const)("is not available to the %s", async (role) => {
    await renderSignedIn(<AttendanceScreen />, { role });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clock in" })).toBeNull();
    expect(api.attendance).not.toHaveBeenCalled();
  });
});
