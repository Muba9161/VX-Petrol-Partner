import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { AttendantLayout } from "@/features/attendant/components/AttendantLayout";
import { attendantApi } from "@/features/attendant/api";
import { listOutlets } from "@/features/outlets/api";
import { renderSignedIn } from "../helpers/app-harness";
import { makeOutlet } from "../helpers/fake-outlets";

jest.mock("@/features/attendant/api", () => ({ attendantApi: { attendance: jest.fn() } }));
jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn() }));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

const api = attendantApi as jest.Mocked<typeof attendantApi>;

beforeEach(() => {
  (listOutlets as jest.MockedFunction<typeof listOutlets>).mockResolvedValue([
    makeOutlet({ id: "outlet-1", name: "City Outlet · Pune", label: "City Outlet", hours: "Open · 6 am – 11 pm", isOpen: true }),
  ]);
});

function layout() {
  return (
    <AttendantLayout title="Attendance" lead="Clock in when your shift starts and out when it ends." leadWithOutlet={false}>
      {null}
    </AttendantLayout>
  );
}

describe("attendant header", () => {
  it("shows the person, their outlet and that they are off shift", async () => {
    api.attendance.mockResolvedValue({ activeLog: null, logs: [] });
    await renderSignedIn(layout());

    expect(await screen.findByText("Arjun R.")).toBeTruthy();
    expect(await screen.findByText("Off shift · City Outlet")).toBeTruthy();
  });

  it("shows on shift while clocked in", async () => {
    api.attendance.mockResolvedValue({ activeLog: { id: "l1", clockInLabel: "6:02 am" }, logs: [] });
    await renderSignedIn(layout());

    expect(await screen.findByText("On shift · City Outlet")).toBeTruthy();
  });

  it("opens the account sheet with fingerprint sign-in from the name", async () => {
    api.attendance.mockResolvedValue({ activeLog: null, logs: [] });
    await renderSignedIn(layout());

    await fireEvent.press(await screen.findByRole("button", { name: "Arjun R., Off shift · City Outlet" }));

    expect(await screen.findByRole("header", { name: "Your account" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Fingerprint sign-in" })).toBeTruthy();
  });

  it("switches the theme and remembers the choice", async () => {
    api.attendance.mockResolvedValue({ activeLog: null, logs: [] });
    await renderSignedIn(layout());

    const toggle = await screen.findByRole("button", { name: /Switch to (light|dark) mode/ });
    const before = toggle.props.accessibilityLabel as string;
    await fireEvent.press(toggle);

    await waitFor(() => expect(SecureStore.setItemAsync).toHaveBeenCalledWith("pp-theme", expect.stringMatching(/light|dark/)));
    expect(screen.getByRole("button", { name: /Switch to (light|dark) mode/ }).props.accessibilityLabel).not.toBe(before);
  });

  it("does not check attendance for a role that cannot clock in", async () => {
    await renderSignedIn(layout(), { role: "Accountant" });
    // The accountant never clocks in, so the header shows only the outlet, not "Off shift".
    expect(await screen.findByText("City Outlet")).toBeTruthy();
    expect(screen.queryByText(/Off shift|On shift/)).toBeNull();
    expect(api.attendance).not.toHaveBeenCalled();
  });
});

describe("signing out", () => {
  it("is not repeated at the bottom of every screen", async () => {
    api.attendance.mockResolvedValue({ activeLog: null, logs: [] });
    await renderSignedIn(layout());

    await screen.findByText("Off shift · City Outlet");
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("works from the account sheet opened by tapping the profile", async () => {
    api.attendance.mockResolvedValue({ activeLog: null, logs: [] });
    const { harness } = await renderSignedIn(layout());

    await fireEvent.press(await screen.findByRole("button", { name: "Arjun R., Off shift · City Outlet" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(harness.api.logout).toHaveBeenCalled());
  });
});
