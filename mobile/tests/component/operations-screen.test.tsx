import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { operationsApi } from "@/features/operations/api";
import type { Equipment, Ticket } from "@/features/operations/schemas";
import { OperationsScreen } from "@/features/operations/screens/OperationsScreen";
import { listOutlets } from "@/features/outlets/api";
import { ApiClientError } from "@/lib/api/errors";
import { renderSignedIn } from "../helpers/app-harness";
import { makeEquipment, makeTicket } from "../helpers/fake-operations";
import { makeOutlet } from "../helpers/fake-outlets";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("@/features/operations/api", () => ({
  operationsApi: {
    tickets: jest.fn(),
    createTicket: jest.fn(),
    setTicketStatus: jest.fn(),
    equipment: jest.fn(),
    addEquipment: jest.fn(),
    setEquipmentStatus: jest.fn(),
  },
}));

const api = operationsApi as jest.Mocked<typeof operationsApi>;

/** The server's lists per outlet; changes update them, as the real server would. */
let tickets: Record<string, Ticket[]>;
let equipment: Record<string, Equipment[]>;

beforeEach(() => {
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1", label: "City Outlet" }),
    makeOutlet({ id: "outlet-2", label: "Highway" }),
  ]);
  tickets = {
    "outlet-1": [
      makeTicket({ id: "t1", title: "Nozzle 3 leaking", priority: "high", equipmentId: "e1", equipmentName: "Dispenser 1" }),
      makeTicket({ id: "t2", title: "Canopy light flickering", status: "in_progress", reporterName: "Anita M." }),
    ],
    "outlet-2": [makeTicket({ id: "t9", title: "Air pump down" })],
  };
  equipment = {
    "outlet-1": [
      makeEquipment({ id: "e1", name: "Dispenser 1", warrantyUntil: "2027-03-31" }),
      makeEquipment({ id: "e2", name: "Tank 1", category: "tank", serialOrCode: "UGT-1", status: "out_of_service" }),
    ],
    "outlet-2": [],
  };
  api.tickets.mockImplementation((outletId) => Promise.resolve(tickets[outletId] ?? []));
  api.equipment.mockImplementation((outletId) => Promise.resolve(equipment[outletId] ?? []));
  api.setTicketStatus.mockImplementation((outletId, id, status) => {
    tickets[outletId] = tickets[outletId]!.map((t) => (t.id === id ? { ...t, status } : t));
    return Promise.resolve({ id, status });
  });
  api.createTicket.mockImplementation((outletId, input) => {
    tickets[outletId] = [makeTicket({ id: "t-new", ...input, reporterName: "Arjun R." }), ...tickets[outletId]!];
    return Promise.resolve({ id: "t-new", title: input.title });
  });
  api.setEquipmentStatus.mockImplementation((outletId, id, status) => {
    equipment[outletId] = equipment[outletId]!.map((e) => (e.id === id ? { ...e, status } : e));
    return Promise.resolve(equipment[outletId]!.find((e) => e.id === id)!);
  });
  api.addEquipment.mockImplementation((outletId, input) => {
    const added = makeEquipment({ id: "e-new", ...input });
    equipment[outletId] = [added, ...equipment[outletId]!];
    return Promise.resolve(added);
  });
});

const ticketRow = (title: string) => screen.findByRole("button", { name: new RegExp(`^${title}, `) });
const section = (name: string) => screen.getByRole("tab", { name });

describe("Maintenance", () => {
  it("lists the outlet's tickets with priority, equipment, reporter and status", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });

    expect(await screen.findByText("Run the outlet")).toBeTruthy();
    expect(await ticketRow("Nozzle 3 leaking")).toBeTruthy();
    expect(screen.getByText("High · Dispenser 1 · by Vikram J.")).toBeTruthy();
    expect(screen.getByText("Medium · by Anita M.")).toBeTruthy();
    // Each status is a filter tab and a chip on the ticket's row.
    expect(screen.getAllByText("Open")).toHaveLength(2);
    expect(screen.getAllByText("In progress")).toHaveLength(2);
    expect(api.tickets).toHaveBeenCalledWith("outlet-1");
  });

  it("filters by status and offers to show every ticket again", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await ticketRow("Nozzle 3 leaking");

    await fireEvent.press(section("In progress"));
    expect(screen.queryByRole("button", { name: /^Nozzle 3 leaking, / })).toBeNull();
    expect(screen.getByRole("button", { name: /^Canopy light flickering, / })).toBeTruthy();

    await fireEvent.press(section("Resolved"));
    expect(screen.getByText("No maintenance tickets match this view.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Show all tickets" }));
    expect(await ticketRow("Nozzle 3 leaking")).toBeTruthy();
  });

  it("opens a ticket and moves it to resolved", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await ticketRow("Nozzle 3 leaking"));

    expect(await screen.findByText("Update ticket")).toBeTruthy();
    expect(screen.getByText("Reported by")).toBeTruthy();
    expect(screen.getByText("14 December 2026")).toBeTruthy();
    await fireEvent.press(within(screen.getByLabelText("Status")).getByRole("radio", { name: "Resolved" }));

    expect(api.setTicketStatus).toHaveBeenCalledWith("outlet-1", "t1", "resolved");
    expect(await screen.findByText("Nozzle 3 leaking · resolved")).toBeTruthy();
    expect(await screen.findByRole("button", { name: /^Nozzle 3 leaking, / })).toBeTruthy();
  });

  it("puts the status back and says why when the save fails", async () => {
    api.setTicketStatus.mockRejectedValue(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await ticketRow("Nozzle 3 leaking"));
    // The reload after the failure never answers, so only the rollback can put the status back.
    api.tickets.mockReturnValue(new Promise(() => undefined));
    await fireEvent.press(within(screen.getByLabelText("Status")).getByRole("radio", { name: "Resolved" }));

    expect(await screen.findByText("Update failed")).toBeTruthy();
    await waitFor(() =>
      expect(within(screen.getByLabelText("Status")).getByRole("radio", { name: "Open" }).props.accessibilityState)
        .toMatchObject({ checked: true }),
    );
  });

  it("checks and opens a new ticket against a piece of equipment", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "New ticket" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Open ticket" }));
    expect(screen.getByText("Describe what needs attention.")).toBeTruthy();
    expect(api.createTicket).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("What needs attention?"), "Hose crack");
    await fireEvent.press(within(screen.getByLabelText("Priority")).getByRole("radio", { name: "Critical" }));
    await fireEvent.press(within(screen.getByLabelText("Equipment (optional)")).getByRole("radio", { name: "Tank 1" }));
    await fireEvent.changeText(screen.getByLabelText("Details"), "Smell of diesel near the tank");
    await fireEvent.press(screen.getByRole("button", { name: "Open ticket" }));

    expect(api.createTicket).toHaveBeenCalledWith("outlet-1", {
      title: "Hose crack",
      description: "Smell of diesel near the tank",
      priority: "critical",
      equipmentId: "e2",
    });
    expect(await screen.findByText("Ticket opened")).toBeTruthy();
    expect(await ticketRow("Hose crack")).toBeTruthy();
  });

  it("opens a ticket about the outlet as a whole", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "New ticket" }));
    await fireEvent.changeText(await screen.findByLabelText("What needs attention?"), "Washroom tap broken");
    const equipmentChoice = within(screen.getByLabelText("Equipment (optional)"));
    await fireEvent.press(equipmentChoice.getByRole("radio", { name: "Tank 1" }));
    await fireEvent.press(equipmentChoice.getByRole("radio", { name: "General outlet" }));
    await fireEvent.press(screen.getByRole("button", { name: "Open ticket" }));

    expect(api.createTicket).toHaveBeenCalledWith("outlet-1", {
      title: "Washroom tap broken",
      description: "",
      priority: "medium",
      equipmentId: null,
    });
  });

  it("loads the other outlet's tickets when the outlet changes", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await ticketRow("Nozzle 3 leaking");
    await fireEvent.press(screen.getByRole("tab", { name: "Highway" }));

    expect(await ticketRow("Air pump down")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Nozzle 3 leaking, / })).toBeNull();
    expect(api.tickets).toHaveBeenCalledWith("outlet-2");
  });
});

describe("Equipment", () => {
  it("lists the register with category, code, warranty and condition", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("tab", { name: "Equipment" }));

    expect(await screen.findByText("2 registered assets")).toBeTruthy();
    expect(screen.getByText("Dispenser · MPD-01 · warranty until 31 March 2027")).toBeTruthy();
    expect(screen.getByText("Underground tank · UGT-1")).toBeTruthy();
    expect(screen.getByText("Operational")).toBeTruthy();
    expect(screen.getByText("Out of service")).toBeTruthy();
  });

  it("changes a piece of equipment's condition", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("tab", { name: "Equipment" }));
    await fireEvent.press(await screen.findByRole("button", { name: /^Tank 1, / }));
    await fireEvent.press(within(screen.getByLabelText("Condition")).getByRole("radio", { name: "Operational" }));

    expect(api.setEquipmentStatus).toHaveBeenCalledWith("outlet-1", "e2", "operational");
    expect(await screen.findByText("Equipment updated")).toBeTruthy();
  });

  it("checks the form and adds equipment with a warranty date", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("tab", { name: "Equipment" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Add equipment" }));
    await fireEvent.changeText(screen.getByLabelText("Warranty until (optional)"), "31/02/2027");
    await fireEvent.press(screen.getByRole("button", { name: "Save equipment" }));

    expect(screen.getByText("Enter equipment name.")).toBeTruthy();
    expect(screen.getByText("Enter serial or asset code.")).toBeTruthy();
    expect(screen.getByText("Enter the date as DD/MM/YYYY.")).toBeTruthy();
    expect(api.addEquipment).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Equipment name"), "DG set");
    await fireEvent.press(within(screen.getByLabelText("Category")).getByRole("radio", { name: "DG generator" }));
    await fireEvent.changeText(screen.getByLabelText("Serial or asset code"), "DG-01");
    await fireEvent.changeText(screen.getByLabelText("Warranty until (optional)"), "30/06/2028");
    await fireEvent.press(screen.getByRole("button", { name: "Save equipment" }));

    expect(api.addEquipment).toHaveBeenCalledWith("outlet-1", {
      name: "DG set",
      category: "generator",
      serialOrCode: "DG-01",
      warrantyUntil: "2028-06-30",
    });
    expect(await screen.findByText("Equipment added")).toBeTruthy();
    expect(await screen.findByText("3 registered assets")).toBeTruthy();
  });

  it("shows the server's message under the field it is about", async () => {
    api.addEquipment.mockRejectedValue(
      new ApiClientError(400, "VALIDATION_ERROR", "Check the form.", { serialOrCode: "Enter serial number or code." }),
    );
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("tab", { name: "Equipment" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Add equipment" }));
    await fireEvent.changeText(screen.getByLabelText("Equipment name"), "DG set");
    await fireEvent.changeText(screen.getByLabelText("Serial or asset code"), "DG-01");
    await fireEvent.press(screen.getByRole("button", { name: "Save equipment" }));

    expect(await screen.findByText("Enter serial number or code.")).toBeTruthy();
    expect(screen.queryByText("Check the form.")).toBeNull();
  });

  it("says when an outlet has no equipment yet", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("tab", { name: "Highway" }));
    await fireEvent.press(screen.getByRole("tab", { name: "Equipment" }));
    expect(await screen.findByText("No equipment logged")).toBeTruthy();
  });
});

describe("Operations for other roles", () => {
  it("lets a supervisor update tickets and equipment, with a link back to More", async () => {
    await renderSignedIn(<OperationsScreen />, { role: "Supervisor" });
    expect(await screen.findByRole("tab", { name: "Equipment" })).toBeTruthy();
    await fireEvent.press(await ticketRow("Nozzle 3 leaking"));
    expect(await screen.findByLabelText("Status")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Back to More" }));
    expect(router.navigate).toHaveBeenCalledWith("/more");
  });

  it.each(["HR", "Fuel attendant", "Accountant"] as const)("is not for %s yet, and loads nothing", async (role) => {
    await renderSignedIn(<OperationsScreen />, { role });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(api.tickets).not.toHaveBeenCalled();
    expect(api.equipment).not.toHaveBeenCalled();
  });

  it("shows the permission message when the server says no", async () => {
    api.tickets.mockRejectedValue(new ApiClientError(403, "FORBIDDEN", "Your role does not permit this action."));
    await renderSignedIn(<OperationsScreen />, { role: "Outlet manager" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
  });

  it("offers a retry when tickets cannot load", async () => {
    api.tickets.mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    await renderSignedIn(<OperationsScreen />, { role: "Owner" });
    expect(await screen.findByText("Can't reach the server.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await ticketRow("Nozzle 3 leaking")).toBeTruthy();
  });
});
