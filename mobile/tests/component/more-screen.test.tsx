import { fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { listOutlets } from "@/features/outlets/api";
import { MoreScreen } from "@/features/more/screens/MoreScreen";
import { renderSignedIn } from "../helpers/app-harness";
import { makeOutlet } from "../helpers/fake-outlets";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));

beforeEach(() => {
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

  it("is not for fuel attendants, who have no portal pages", async () => {
    await renderSignedIn(<MoreScreen />, { role: "Fuel attendant" });
    expect(await screen.findByText("Your role can't open this")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Outlets/ })).toBeNull();
  });
});
