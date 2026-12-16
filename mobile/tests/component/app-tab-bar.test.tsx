import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { AppTabBar } from "@/features/attendant/components/AppTabBar";
import type { MembershipRole } from "@/features/auth/roles";
import { renderSignedIn } from "../helpers/app-harness";

jest.mock("@/features/outlets/api", () => ({ listOutlets: jest.fn().mockResolvedValue([]) }));

const ROUTES = [
  "index",
  "overview",
  "documents",
  "fingerprint",
  "availability",
  "team",
  "checklist",
  "attendance",
  "more",
  "outlets",
  "account",
];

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
  await renderSignedIn(<AppTabBar {...barProps("availability")} />, { role });
  await waitFor(() => expect(screen.queryByText("Loading", { exact: false })).toBeNull());
  return screen.queryAllByRole("tab").map((tab) => tab.props.accessibilityLabel as string);
}

describe("bottom tab bar", () => {
  it("gives floor staff the web app's three attendant tabs", async () => {
    await renderSignedIn(<AppTabBar {...barProps("availability")} />, { role: "Fuel attendant" });
    await screen.findByRole("tab", { name: "Availability" });
    expect(screen.getAllByRole("tab").map((tab) => tab.props.accessibilityLabel)).toEqual([
      "Availability",
      "Checklist",
      "Attendance",
    ]);
  });

  it("gives the owner the prototype's bar, with Team and no shift tabs", async () => {
    expect(await tabsFor("Owner")).toEqual(["Overview", "Docs", "Fuel", "Team", "More"]);
  });

  it("gives the general manager no shift tabs either", async () => {
    expect(await tabsFor("General manager")).toEqual(["Overview", "Docs", "Fuel", "Team", "More"]);
  });

  it("keeps Checklist and Attendance for the outlet manager, with Team under More as the bar is full", async () => {
    expect(await tabsFor("Outlet manager")).toEqual(["Overview", "Docs", "Fuel", "Checklist", "Attendance", "More"]);
  });

  it("gives the supervisor More, but floor staff keep their three tabs", async () => {
    expect(await tabsFor("Supervisor")).toEqual(["Overview", "Fuel", "Checklist", "Attendance", "More"]);
  });

  it("keeps More highlighted while Outlets is open", async () => {
    await renderSignedIn(<AppTabBar {...barProps("outlets")} />, { role: "Owner" });
    const more = await screen.findByRole("tab", { name: "More" });
    expect(more.props.accessibilityState).toMatchObject({ selected: true });
  });

  it("highlights Team for the owner, whose bar has it", async () => {
    await renderSignedIn(<AppTabBar {...barProps("team")} />, { role: "Owner" });
    const team = await screen.findByRole("tab", { name: "Team" });
    expect(team.props.accessibilityState).toMatchObject({ selected: true });
  });

  it("keeps More highlighted while the outlet manager has Team open", async () => {
    await renderSignedIn(<AppTabBar {...barProps("team")} />, { role: "Outlet manager" });
    const more = await screen.findByRole("tab", { name: "More" });
    expect(more.props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.queryByRole("tab", { name: "Team" })).toBeNull();
  });

  it("gives the outlet manager Docs too", async () => {
    expect(await tabsFor("Outlet manager")).toContain("Docs");
  });

  it("keeps Docs from the supervisor, who cannot read documents", async () => {
    expect(await tabsFor("Supervisor")).not.toContain("Docs");
  });

  it("gives HR Overview, Team, attendance and More", async () => {
    expect(await tabsFor("HR")).toEqual(["Overview", "Team", "Attendance", "More"]);
  });

  it("gives the accountant Overview and More", async () => {
    expect(await tabsFor("Accountant")).toEqual(["Overview", "More"]);
  });

  it("highlights Overview when the plain home route is showing for the owner", async () => {
    await renderSignedIn(<AppTabBar {...barProps("index")} />, { role: "Owner" });
    const current = await screen.findByRole("tab", { name: "Overview" });
    expect(current.props.accessibilityState).toMatchObject({ selected: true });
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
    await renderSignedIn(<AppTabBar {...barProps("index")} />, { role: "Fuel attendant" });

    const current = await screen.findByRole("tab", { name: "Availability" });
    expect(current.props.accessibilityState).toMatchObject({ selected: true });
  });

  it("hides while the fingerprint offer is showing", async () => {
    await renderSignedIn(<AppTabBar {...barProps("index")} />, { offerFingerprint: true });
    await waitFor(() => expect(screen.queryByRole("tab")).toBeNull());
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
