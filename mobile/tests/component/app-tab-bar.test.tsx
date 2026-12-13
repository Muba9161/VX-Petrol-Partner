import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { AppTabBar } from "@/features/attendant/components/AppTabBar";
import type { MembershipRole } from "@/features/auth/roles";
import { renderSignedIn } from "../helpers/app-harness";

jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn().mockResolvedValue([]) }));

const ROUTES = ["index", "fingerprint", "availability", "checklist", "attendance", "account"];

function barProps(active: string, navigateToTab = jest.fn()): BottomTabBarProps {
  return {
    state: {
      routes: ROUTES.map((name) => ({ key: `${name}-key`, name })),
      index: ROUTES.indexOf(active),
    },
    navigateToTab,
    descriptors: {},
    emitter: {},
    insets: { top: 0, left: 0, right: 0, bottom: 34 },
  } as unknown as BottomTabBarProps;
}

async function tabsFor(role: MembershipRole) {
  await renderSignedIn(<AppTabBar {...barProps("account")} />, { role });
  await screen.findByRole("tab", { name: "Account" });
  return screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel as string);
}

describe("bottom tab bar", () => {
  it("gives floor staff all four tabs", async () => {
    expect(await tabsFor("Fuel attendant")).toEqual(["Availability", "Checklist", "Attendance", "Account"]);
  });

  it("gives HR attendance and account only", async () => {
    expect(await tabsFor("HR")).toEqual(["Attendance", "Account"]);
  });

  it("gives the accountant the account tab only", async () => {
    expect(await tabsFor("Accountant")).toEqual(["Account"]);
  });

  it("marks the current tab and switches to the pressed one", async () => {
    const navigateToTab = jest.fn();
    await renderSignedIn(<AppTabBar {...barProps("availability", navigateToTab)} />);

    const current = await screen.findByRole("tab", { name: "Availability" });
    expect(current.props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(screen.getByRole("tab", { name: "Checklist" }));
    expect(navigateToTab).toHaveBeenCalledWith("checklist-key");
  });

  it("stays hidden on screens that are not tabs", async () => {
    await renderSignedIn(<AppTabBar {...barProps("fingerprint")} />);
    expect(screen.queryByRole("tab")).toBeNull();
  });

  it("highlights the role's first tab when the plain home route is showing", async () => {
    await renderSignedIn(<AppTabBar {...barProps("index")} />, { role: "HR" });

    const current = await screen.findByRole("tab", { name: "Attendance" });
    expect(current.props.accessibilityState).toMatchObject({ selected: true });
  });

  it("hides while the fingerprint offer is showing", async () => {
    await renderSignedIn(<AppTabBar {...barProps("index")} />, { offerFingerprint: true });
    await waitFor(() => expect(screen.queryByRole("tab")).toBeNull());
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
