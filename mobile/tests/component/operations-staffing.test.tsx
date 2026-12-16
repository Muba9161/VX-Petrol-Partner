import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { attendantApi } from "@/features/attendant/api";
import { operationsApi } from "@/features/operations/api";
import type { Shift, StaffLeave } from "@/features/operations/schemas";
import { OperationsScreen } from "@/features/operations/screens/OperationsScreen";
import { listOutlets } from "@/features/outlets/api";
import { teamApi } from "@/features/team/api";
import { ApiClientError } from "@/lib/api/errors";
import { addDays, todayIst } from "@/lib/format";
import { renderSignedIn } from "../helpers/app-harness";
import { makeClockIn, makeShift, makeStaffLeave } from "../helpers/fake-operations";
import { makeOutlet } from "../helpers/fake-outlets";
import { makeMember, makeTeam } from "../helpers/fake-team";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("@/features/team/api", () => ({ teamApi: { list: jest.fn() } }));
jest.mock("@/features/attendant/api", () => ({ attendantApi: { attendance: jest.fn() } }));
jest.mock("@/features/operations/api", () => ({
  operationsApi: {
    tickets: jest.fn(),
    equipment: jest.fn(),
    shifts: jest.fn(),
    scheduleShift: jest.fn(),
    staffLeaves: jest.fn(),
    decideLeave: jest.fn(),
  },
}));

const api = operationsApi as jest.Mocked<typeof operationsApi>;

/** The server's lists; changes update them, as the real server would. */
let shifts: Shift[];
let leaves: StaffLeave[];

beforeEach(() => {
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1", label: "City Outlet" }),
  ]);
  (teamApi.list as jest.MockedFunction<typeof teamApi.list>).mockResolvedValue(
    makeTeam({
      members: [
        makeMember({ id: "m1", userId: "user-v", name: "Vikram J." }),
        makeMember({ id: "m2", userId: "user-a", name: "Anita M.", role: "Supervisor" }),
        makeMember({ id: "m3", userId: "user-s", name: "Suresh K.", role: "Outlet manager", outletId: "outlet-2" }),
        makeMember({ id: "m4", userId: "user-r", name: "Ravi T.", status: "deactivated" }),
      ],
    }),
  );
  (attendantApi.attendance as jest.MockedFunction<typeof attendantApi.attendance>).mockResolvedValue({
    activeLog: null,
    logs: [
      makeClockIn({ id: "a1", userName: "Anita M.", clockOutLabel: null, clockOutAt: null, durationLabel: "Active" }),
      makeClockIn({ id: "a2" }),
    ],
  });
  shifts = [
    makeShift({ id: "s1", status: "active" }),
    makeShift({ id: "s2", userName: "Anita M.", roleLabel: "Supervisor", status: "completed" }),
  ];
  leaves = [
    makeStaffLeave({ id: "l1" }),
    makeStaffLeave({ id: "l2", userName: "Anita M.", leaveType: "casual", reason: "Family function", status: "approved" }),
  ];
  api.shifts.mockImplementation(() => Promise.resolve(shifts));
  api.staffLeaves.mockImplementation(() => Promise.resolve(leaves));
  api.scheduleShift.mockImplementation((_outletId, input) => {
    shifts = [makeShift({ id: "s-new", ...input, userName: "Anita M." }), ...shifts];
    return Promise.resolve({ id: "s-new" });
  });
  api.decideLeave.mockImplementation((_outletId, id, status) => {
    leaves = leaves.map((l) => (l.id === id ? { ...l, status } : l));
    return Promise.resolve({ id, status });
  });
});

async function openSection(name: string) {
  await fireEvent.press(await screen.findByRole("tab", { name }));
}

describe("Shifts and attendance", () => {
  it("lists shifts and everyone's recent clock-ins", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await openSection("Shifts");

    expect(await screen.findByText("16 December 2026 · 6:00 am – 2:00 pm · Fuel attendant")).toBeTruthy();
    expect(screen.getByText("Completed")).toBeTruthy();

    expect(await screen.findByText("15 December 2026 · 6:02 am – On shift")).toBeTruthy();
    // Vikram's shift is active, and Anita's open clock-in reads "Active" too, as on the web.
    expect(screen.getAllByText("Active")).toHaveLength(2);
    expect(screen.getByText("15 December 2026 · 6:02 am – 2:05 pm")).toBeTruthy();
    expect(screen.getByText("8h 3m")).toBeTruthy();
  });

  it("schedules a shift for someone at this outlet", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await openSection("Shifts");
    await fireEvent.press(await screen.findByRole("button", { name: "Schedule shift" }));

    const staff = within(await screen.findByLabelText("Staff member"));
    // Only active people who work here; the first is picked, with their role.
    expect(staff.getAllByRole("radio").map((r) => r.props.accessibilityLabel)).toEqual([
      "Vikram J. (Fuel attendant)",
      "Anita M. (Supervisor)",
    ]);
    expect(screen.getByLabelText("Role label").props.value).toBe("Fuel attendant");

    await fireEvent.press(staff.getByRole("radio", { name: "Anita M. (Supervisor)" }));
    expect(screen.getByLabelText("Role label").props.value).toBe("Supervisor");
    await fireEvent.press(screen.getByRole("button", { name: "Date: next day" }));
    await fireEvent.changeText(screen.getByLabelText("Start time"), "2:00 pm");
    await fireEvent.changeText(screen.getByLabelText("End time"), "10:00 pm");
    await fireEvent.press(screen.getByRole("button", { name: "Save shift" }));

    expect(api.scheduleShift).toHaveBeenCalledWith("outlet-1", {
      userId: "user-a",
      shiftDate: addDays(todayIst(), 1),
      startTime: "2:00 pm",
      endTime: "10:00 pm",
      roleLabel: "Supervisor",
    });
    expect(await screen.findByText("Shift scheduled")).toBeTruthy();
    expect(await screen.findByText(/2:00 pm – 10:00 pm · Supervisor$/)).toBeTruthy();
  });

  it("checks the form and shows the server's message under the staff member", async () => {
    api.scheduleShift.mockRejectedValue(
      new ApiClientError(400, "VALIDATION_ERROR", "Selected staff member is not assigned to this outlet.", {
        userId: "Selected staff member is not assigned to this outlet.",
      }),
    );
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await openSection("Shifts");
    await fireEvent.press(await screen.findByRole("button", { name: "Schedule shift" }));
    await fireEvent.changeText(await screen.findByLabelText("Start time"), "");
    await fireEvent.press(screen.getByRole("button", { name: "Save shift" }));
    expect(screen.getByText("Enter start time.")).toBeTruthy();
    expect(api.scheduleShift).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Start time"), "6:00 am");
    await fireEvent.press(screen.getByRole("button", { name: "Save shift" }));
    expect(await screen.findByText("Selected staff member is not assigned to this outlet.")).toBeTruthy();
  });

  it("does not let a supervisor schedule, as on the web, and does not load the team", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Supervisor" });
    await openSection("Shifts");
    expect(await screen.findByText("Completed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Schedule shift" })).toBeNull();
    expect(teamApi.list).not.toHaveBeenCalled();
    expect(screen.queryByRole("tab", { name: "Leave" })).toBeNull();
  });

  it("says when nothing is scheduled yet", async () => {
    shifts = [];
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await openSection("Shifts");
    expect(await screen.findByText("No shifts scheduled yet for this outlet.")).toBeTruthy();
  });
});

describe("Leave", () => {
  const leaveRow = (name: string) => screen.findByRole("button", { name: new RegExp(`^${name} · `) });

  it("opens straight to shifts for HR, with leave beside it", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "HR" });
    expect(await screen.findByText("Completed")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Leave" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Maintenance" })).toBeNull();
    expect(api.tickets).not.toHaveBeenCalled();
  });

  it("lists requests and approves a pending one", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "HR" });
    await openSection("Leave");

    expect(await screen.findByText("1 waiting for a decision.")).toBeTruthy();
    expect(screen.getByText("17 December 2026 to 18 December 2026 · Fever")).toBeTruthy();
    await fireEvent.press(await leaveRow("Vikram J."));
    expect(await screen.findByText("Leave request")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Approve" }));

    expect(api.decideLeave).toHaveBeenCalledWith("outlet-1", "l1", "approved");
    expect(await screen.findByText("Leave approved")).toBeTruthy();
    expect(await screen.findByText("No requests waiting for a decision.")).toBeTruthy();
  });

  it("declines a request", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await openSection("Leave");
    await fireEvent.press(await leaveRow("Vikram J."));
    await fireEvent.press(await screen.findByRole("button", { name: "Decline" }));

    expect(api.decideLeave).toHaveBeenCalledWith("outlet-1", "l1", "declined");
    expect(await screen.findByText("Leave declined")).toBeTruthy();
  });

  it("says why when someone else decided first, and shows their decision", async () => {
    api.decideLeave.mockImplementation((_outletId, id) => {
      leaves = leaves.map((l) => (l.id === id ? { ...l, status: "declined" } : l));
      return Promise.reject(new ApiClientError(409, "CONFLICT", "This leave request has already been reviewed."));
    });
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await openSection("Leave");
    await fireEvent.press(await leaveRow("Vikram J."));
    await fireEvent.press(await screen.findByRole("button", { name: "Approve" }));

    expect(await screen.findByText("Decision failed")).toBeTruthy();
    expect(screen.getByText("This leave request has already been reviewed.")).toBeTruthy();
    // The reload shows the other decision, and the buttons go.
    await waitFor(() => expect(screen.queryByRole("button", { name: "Approve" })).toBeNull());
  });

  it("offers no decision on a request already decided", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await openSection("Leave");
    await fireEvent.press(await leaveRow("Anita M."));
    expect(await screen.findByText("Family function")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Decline" })).toBeNull();
  });

  it("says when nobody has asked for leave", async () => {
    leaves = [];
    await renderSignedIn(<OperationsScreen />, { role: "HR" });
    await openSection("Leave");
    expect(await screen.findByText("Nobody at this outlet has asked for leave.")).toBeTruthy();
  });
});
