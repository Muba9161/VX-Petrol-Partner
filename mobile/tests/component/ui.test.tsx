import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  PermissionState,
  Switch,
  Tabs,
} from "@/components/ui";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";

async function renderThemed(ui: ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

describe("Button", () => {
  it("is an accessible button that calls onPress", async () => {
    const onPress = jest.fn();
    await renderThemed(<Button label="Sign in" onPress={onPress} />);

    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("ignores presses and reports busy while loading", async () => {
    const onPress = jest.fn();
    await renderThemed(<Button label="Sign in" onPress={onPress} loading />);

    const button = screen.getByRole("button", { name: "Sign in" });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("ignores presses when disabled", async () => {
    const onPress = jest.fn();
    await renderThemed(<Button label="Save" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("Chip", () => {
  it("shows its label as text", async () => {
    await renderThemed(<Chip label="Verified" tone="success" />);
    expect(screen.getByText("Verified")).toBeTruthy();
  });
});

describe("Switch", () => {
  it("is a labelled switch that reports the opposite value when pressed", async () => {
    const onValueChange = jest.fn();
    await renderThemed(<Switch value={false} onValueChange={onValueChange} label="Visible on Saarthi" />);

    const toggle = screen.getByRole("switch", { name: "Visible on Saarthi" });
    expect(toggle.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(toggle);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it("shows the on state and does nothing when disabled", async () => {
    const onValueChange = jest.fn();
    await renderThemed(<Switch value onValueChange={onValueChange} label="Open now" disabled />);

    const toggle = screen.getByRole("switch", { name: "Open now" });
    expect(toggle.props.accessibilityState).toMatchObject({ checked: true, disabled: true });
    await fireEvent.press(toggle);
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("Tabs", () => {
  const options = [
    { value: "all", label: "All" },
    { value: "open", label: "Open" },
  ] as const;

  it("marks the selected tab and changes on press", async () => {
    const onChange = jest.fn();
    await renderThemed(<Tabs options={options} value="all" onChange={onChange} />);

    expect(screen.getByRole("tab", { name: "All" }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    await fireEvent.press(screen.getByRole("tab", { name: "Open" }));
    expect(onChange).toHaveBeenCalledWith("open");
  });
});

describe("state messages", () => {
  it("explains an empty state with an optional action", async () => {
    const onAction = jest.fn();
    await renderThemed(
      <EmptyState
        title="No outlets yet"
        message="Add your first outlet."
        actionLabel="Add outlet"
        onAction={onAction}
      />,
    );

    expect(screen.getByText("No outlets yet")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Add outlet" }));
    expect(onAction).toHaveBeenCalled();
  });

  it("offers retry on errors and announces them as alerts", async () => {
    const onRetry = jest.fn();
    await renderThemed(<ErrorState message="Can't reach the server." onRetry={onRetry} />);

    expect(screen.getByRole("alert")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("omits the retry button when there is nothing to retry", async () => {
    await renderThemed(<ErrorState message="Not found." />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says who can grant access on a permission state", async () => {
    await renderThemed(<PermissionState askWho="your outlet manager" />);
    expect(screen.getByText("Ask your outlet manager if you need access.")).toBeTruthy();
  });
});

describe("ThemeProvider", () => {
  it("throws when the hook is used outside the provider", async () => {
    function Probe() {
      useTheme();
      return null;
    }
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(render(<Probe />)).rejects.toThrow("useTheme must be used inside ThemeProvider.");
    spy.mockRestore();
  });
});
