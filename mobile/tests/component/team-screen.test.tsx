import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { Share } from "react-native";
import { listOutlets } from "@/features/outlets/api";
import { teamApi } from "@/features/team/api";
import type { Team } from "@/features/team/schemas";
import { TeamScreen } from "@/features/team/screens/TeamScreen";
import { ApiClientError } from "@/lib/api/errors";
import { renderSignedIn } from "../helpers/app-harness";
import { makeOutlet } from "../helpers/fake-outlets";
import { makeInvite, makeMember, makeTeam } from "../helpers/fake-team";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("@/features/team/api", () => ({
  teamApi: { list: jest.fn(), invite: jest.fn(), update: jest.fn() },
}));

const api = teamApi as jest.Mocked<typeof teamApi>;
const OWNER_INVITES = ["General manager", "Outlet manager", "Supervisor", "Fuel attendant", "HR", "Accountant"] as const;

/** The server's team; invites and updates change it, as the real server would. */
let server: Team;

beforeEach(() => {
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1", label: "City Outlet" }),
    makeOutlet({ id: "outlet-2", label: "Highway" }),
  ]);
  server = makeTeam({
    members: [
      makeMember({ id: "m1", name: "Vikram J.", mobile: "+919822044556" }),
      makeMember({ id: "m2", name: "Anita M.", role: "Supervisor", mobile: "+919822077889" }),
      makeMember({
        id: "m3",
        name: "Suresh K.",
        role: "Outlet manager",
        mobile: "+919811033445",
        status: "deactivated",
        outletId: "outlet-2",
        outletLabel: "Highway",
      }),
      makeMember({
        id: "m4",
        userId: "user-1",
        name: "Arjun R.",
        role: "Owner",
        mobile: "+919811011223",
        outletId: null,
        outletLabel: "All outlets",
      }),
    ],
    pendingInvites: [makeInvite({ id: "i1", name: "Rohit V.", mobile: "+919833055667" })],
    invitableRoles: [...OWNER_INVITES],
  });
  api.list.mockImplementation(() => Promise.resolve(server));
  api.update.mockImplementation((id, change) => {
    server = { ...server, members: server.members.map((m) => (m.id === id ? { ...m, ...change } : m)) };
    const member = server.members.find((m) => m.id === id)!;
    return Promise.resolve({ id, role: member.role, status: member.status });
  });
  api.invite.mockImplementation((input) =>
    Promise.resolve({ invite: { id: "i2", name: input.name }, inviteUrl: "https://app.example/invite/abc123" }),
  );
});

/** A member's row: "Name, Role · Outlet" (the header's account button also starts with the owner's name). */
const memberRow = (name: string) => screen.findByRole("button", { name: new RegExp(`^${name}, .+ · `) });

describe("Team for the owner", () => {
  it("lists members with role, outlet and status, and the pending invites", async () => {
    await renderSignedIn(<TeamScreen />, { role: "Owner" });

    expect(await screen.findByText("4 team members · 1 pending invite.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Vikram J., Fuel attendant · City Outlet" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Arjun R., Owner · All outlets" })).toBeTruthy();
    expect(screen.getAllByText("Active")).toHaveLength(3);
    expect(screen.getByText("Deactivated")).toBeTruthy();

    expect(screen.getByText("Awaiting password setup")).toBeTruthy();
    expect(screen.getByText("Rohit V. · Fuel attendant")).toBeTruthy();
    expect(screen.getByText("+91 98330 55667 · City Outlet · expires 23 December 2026")).toBeTruthy();
    expect(screen.getByText("Invite pending")).toBeTruthy();
    // Team is the owner's own tab, so there is no link back to More.
    expect(screen.queryByRole("button", { name: "Back to More" })).toBeNull();
  });

  it("searches, filters by outlet and role, and clears the filters", async () => {
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    await memberRow("Vikram J.");

    await fireEvent.changeText(screen.getByLabelText("Search team"), "98220");
    expect(screen.queryByRole("button", { name: /^Suresh K\./ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Anita M\./ })).toBeTruthy();
    expect(screen.queryByText("Rohit V. · Fuel attendant")).toBeNull();

    await fireEvent.changeText(screen.getByLabelText("Search team"), "");
    await fireEvent.press(within(screen.getByLabelText("Outlet")).getByRole("radio", { name: "Highway" }));
    expect(screen.getByRole("button", { name: /^Suresh K\./ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Vikram J\./ })).toBeNull();

    await fireEvent.press(within(screen.getByLabelText("Role")).getByRole("radio", { name: "Supervisor" }));
    expect(screen.getByText("No team member matches these filters.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Clear filters" }));
    expect(await memberRow("Vikram J.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Suresh K\./ })).toBeTruthy();
  });

  it("opens a member and changes their role", async () => {
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    await fireEvent.press(await memberRow("Vikram J."));

    expect(await screen.findByText("+91 98220 44556")).toBeTruthy();
    const roles = within(screen.getByLabelText("Change role"));
    await fireEvent.press(roles.getByRole("radio", { name: "Supervisor" }));

    expect(api.update).toHaveBeenCalledWith("m1", { role: "Supervisor" });
    expect(await screen.findByText("Vikram J. is now Supervisor.")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Vikram J., Supervisor · City Outlet" })).toBeTruthy();
  });

  it("puts the role back and says why when the server refuses", async () => {
    api.update.mockRejectedValue(
      new ApiClientError(409, "CONFLICT", "The sole active owner cannot be demoted or deactivated."),
    );
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    await fireEvent.press(await memberRow("Arjun R."));
    // The reload after the failure never answers, so only the rollback can put the role back.
    api.list.mockReturnValue(new Promise(() => undefined));
    await fireEvent.press(within(screen.getByLabelText("Change role")).getByRole("radio", { name: "HR" }));

    expect(await screen.findByText("Role update failed")).toBeTruthy();
    expect(screen.getByText("The sole active owner cannot be demoted or deactivated.")).toBeTruthy();
    await waitFor(() =>
      expect(within(screen.getByLabelText("Change role")).getByRole("radio", { name: "Owner" }).props.accessibilityState)
        .toMatchObject({ checked: true }),
    );
  });

  it("deactivates a member only after confirming", async () => {
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    await fireEvent.press(await memberRow("Anita M."));
    await fireEvent.press(await screen.findByRole("button", { name: "Deactivate" }));

    expect(screen.getByText("Deactivate Anita M.?")).toBeTruthy();
    expect(screen.getByText(/lose access to City Outlet straight away/)).toBeTruthy();
    expect(api.update).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Deactivate" }));

    expect(api.update).toHaveBeenCalledWith("m2", { status: "deactivated" });
    expect(await screen.findByText("Access deactivated")).toBeTruthy();
    expect(await screen.findAllByText("Deactivated")).toHaveLength(2);
  });

  it("restores a deactivated member", async () => {
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    await fireEvent.press(await memberRow("Suresh K."));
    // A deactivated member's role cannot be changed until they are restored.
    expect(screen.queryByLabelText("Change role")).toBeNull();
    await fireEvent.press(await screen.findByRole("button", { name: "Reactivate" }));
    expect(screen.getByText("Suresh K. will regain access to Highway.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Reactivate" }));

    expect(api.update).toHaveBeenCalledWith("m3", { status: "active" });
    expect(await screen.findByText("Access restored")).toBeTruthy();
  });
});

describe("Inviting staff", () => {
  it("checks the form, sends the invite and shares the onboarding link", async () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Invite staff" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Create invite" }));

    expect(screen.getByText("Enter the person's name.")).toBeTruthy();
    expect(screen.getByText("Enter a 10-digit mobile number starting with 6, 7, 8 or 9.")).toBeTruthy();
    expect(api.invite).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Full name"), "Rohit V.");
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "+91 98330 55667");
    await fireEvent.press(screen.getByRole("button", { name: "Create invite" }));

    expect(api.invite).toHaveBeenCalledWith({
      name: "Rohit V.",
      mobile: "9833055667",
      role: "Fuel attendant",
      outletId: "outlet-1",
    });
    expect(await screen.findByText("https://app.example/invite/abc123")).toBeTruthy();
    expect(screen.getByText(/^Share the onboarding link with Rohit V\./)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Share link" }));
    expect(share).toHaveBeenCalledWith({
      message: "Join our team on Petrol Partner: https://app.example/invite/abc123",
    });
  });

  it("invites a business-wide role for every outlet", async () => {
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Invite staff" }));
    await screen.findByRole("button", { name: "Create invite" });
    // The screen has Role and Outlet filters too; the sheet's groups come last.
    const sheetRoles = screen.getAllByLabelText("Role").at(-1)!;
    await fireEvent.press(within(sheetRoles).getByRole("radio", { name: "Accountant" }));
    expect(
      within(screen.getAllByLabelText("Outlet").at(-1)!).getByRole("radio", { name: "All outlets" }).props
        .accessibilityState,
    ).toMatchObject({ checked: true });

    await fireEvent.changeText(screen.getByLabelText("Full name"), "Meena P.");
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "9876543210");
    await fireEvent.press(screen.getByRole("button", { name: "Create invite" }));
    expect(api.invite).toHaveBeenCalledWith({ name: "Meena P.", mobile: "9876543210", role: "Accountant", outletId: null });
  });

  it("shows the server's message under the mobile number", async () => {
    api.invite.mockRejectedValue(
      new ApiClientError(409, "CONFLICT", "This mobile number is already active in your organization.", {
        mobile: "This mobile number is already on your team.",
      }),
    );
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    await fireEvent.press(await screen.findByRole("button", { name: "Invite staff" }));
    await fireEvent.changeText(screen.getByLabelText("Full name"), "Vikram J.");
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "9822044556");
    await fireEvent.press(screen.getByRole("button", { name: "Create invite" }));

    expect(await screen.findByText("This mobile number is already on your team.")).toBeTruthy();
    expect(screen.queryByText("This mobile number is already active in your organization.")).toBeNull();
  });
});

describe("Team for other roles", () => {
  it("keeps a general manager away from the owner's role and access", async () => {
    server = { ...server, invitableRoles: ["Outlet manager", "Supervisor", "Fuel attendant", "HR", "Accountant"] };
    await renderSignedIn(<TeamScreen />, { role: "General manager" });
    await fireEvent.press(await memberRow("Arjun R."));

    expect(await screen.findByText("+91 98110 11223")).toBeTruthy();
    expect(screen.queryByLabelText("Change role")).toBeNull();
    expect(screen.queryByRole("button", { name: "Deactivate" })).toBeNull();
  });

  it("opens from More for the outlet manager, with a link back", async () => {
    await renderSignedIn(<TeamScreen />, { role: "Outlet manager" });
    await fireEvent.press(await screen.findByRole("button", { name: "Back to More" }));
    expect(router.navigate).toHaveBeenCalledWith("/more");
  });

  it("hides inviting from someone who cannot invite", async () => {
    server = { ...server, invitableRoles: [] };
    await renderSignedIn(<TeamScreen />, { role: "HR" });
    await memberRow("Vikram J.");
    expect(screen.queryByRole("button", { name: "Invite staff" })).toBeNull();
  });

  it("is not for supervisors, and does not load the team", async () => {
    await renderSignedIn(<TeamScreen />, { role: "Supervisor" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(api.list).not.toHaveBeenCalled();
  });

  it("shows the permission message when the server says no", async () => {
    api.list.mockRejectedValue(new ApiClientError(403, "FORBIDDEN", "Your role does not permit this action."));
    await renderSignedIn(<TeamScreen />, { role: "HR" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
  });

  it("offers a retry when the team cannot load", async () => {
    api.list.mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server."));
    await renderSignedIn(<TeamScreen />, { role: "Owner" });
    expect(await screen.findByText("Can't reach the server.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await memberRow("Vikram J.")).toBeTruthy();
  });
});
