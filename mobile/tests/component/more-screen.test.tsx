import { fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { listOutlets } from "@/features/outlets/api";
import { MoreScreen } from "@/features/more/screens/MoreScreen";
import { teamApi } from "@/features/team/api";
import { renderSignedIn } from "../helpers/app-harness";
import { makeOutlet } from "../helpers/fake-outlets";
import { makeMember, makeTeam } from "../helpers/fake-team";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("@/features/team/api", () => ({ teamApi: { list: jest.fn() } }));

beforeEach(() => {
  (teamApi.list as jest.MockedFunction<typeof teamApi.list>).mockResolvedValue(
    makeTeam({ members: [makeMember({ id: "m1" }), makeMember({ id: "m2" })] }),
  );
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1" }),
    makeOutlet({ id: "outlet-2", label: "Highway" }),
  ]);
});

describe("More", () => {
  it("lists Outlets under Manage and opens it", async () => {
    await renderSignedIn(<MoreScreen />, { role: "Owner" });
    const row = await screen.findByRole("button", { name: "Outlets, 2 outlets · add or edit" });
    await fireEvent.press(row);
    expect(router.navigate).toHaveBeenCalledWith("/outlets");
  });

  it("does not offer editing to roles that cannot change outlets", async () => {
    await renderSignedIn(<MoreScreen />, { role: "Accountant" });
    expect(await screen.findByRole("button", { name: "Outlets, 2 outlets" })).toBeTruthy();
  });

  it("lists Team for the outlet manager, whose tab bar is full", async () => {
    await renderSignedIn(<MoreScreen />, { role: "Outlet manager" });
    const row = await screen.findByRole("button", { name: "Team, 2 members · invite or manage" });
    await fireEvent.press(row);
    expect(router.navigate).toHaveBeenCalledWith("/team");
  });

  it("leaves Team out for roles that have it as a tab, and does not load it", async () => {
    await renderSignedIn(<MoreScreen />, { role: "Owner" });
    await screen.findByRole("button", { name: /^Outlets/ });
    expect(screen.queryByRole("button", { name: /^Team/ })).toBeNull();
    expect(teamApi.list).not.toHaveBeenCalled();
  });

  it("lists Operations with the sections the person can use, and opens it", async () => {
    await renderSignedIn(<MoreScreen />, { role: "Owner" });
    const row = await screen.findByRole("button", {
      name: "Operations, Maintenance, equipment, shifts and leave",
    });
    await fireEvent.press(row);
    expect(router.navigate).toHaveBeenCalledWith("/operations");
  });

  it.each([
    ["Supervisor", "Operations, Maintenance, equipment and shifts"],
    ["HR", "Operations, Shifts and leave"],
  ] as const)("lists Operations for %s with their sections", async (role, name) => {
    await renderSignedIn(<MoreScreen />, { role });
    expect(await screen.findByRole("button", { name })).toBeTruthy();
  });

  it("leaves Operations out for accountants", async () => {
    await renderSignedIn(<MoreScreen />, { role: "Accountant" });
    await screen.findByRole("button", { name: /^Outlets/ });
    expect(screen.queryByRole("button", { name: /^Operations/ })).toBeNull();
  });

  it("is not for fuel attendants, who have no portal pages", async () => {
    await renderSignedIn(<MoreScreen />, { role: "Fuel attendant" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Outlets/ })).toBeNull();
  });
});
