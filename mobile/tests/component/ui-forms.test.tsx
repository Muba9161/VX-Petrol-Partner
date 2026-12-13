import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState, type ReactElement } from "react";
import {
  Avatar,
  Banner,
  IconButton,
  Input,
  Modal,
  Row,
  TabBar,
  Toast,
} from "@/components/ui";
import { ICONS } from "@/components/ui/icons";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider } from "@/theme/ThemeProvider";

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function renderThemed(ui: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={SAFE_AREA}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe("Input", () => {
  it("is labelled, reports typing and shows a fixed prefix", async () => {
    const onChangeText = jest.fn();
    await renderThemed(
      <Input label="Mobile number" prefix="+91" value="" onChangeText={onChangeText} />,
    );

    expect(screen.getByText("+91")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "9811011223");
    expect(onChangeText).toHaveBeenCalledWith("9811011223");
  });

  it("announces an error message", async () => {
    await renderThemed(
      <Input label="Email" value="" onChangeText={jest.fn()} error="Enter a valid email address." />,
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
  });

  it("hides a secret value until the show button is pressed", async () => {
    await renderThemed(<Input label="Password" value="hunter22" onChangeText={jest.fn()} secret />);

    expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password").props.secureTextEntry).toBe(false);
    expect(screen.getByRole("button", { name: "Hide password" })).toBeTruthy();
  });
});

describe("IconButton", () => {
  it("is a labelled button", async () => {
    const onPress = jest.fn();
    await renderThemed(<IconButton icon="bell" label="Notifications" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Notifications" }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe("Avatar", () => {
  it("shows initials and is labelled with the full name", async () => {
    await renderThemed(<Avatar name="Arjun R." />);
    expect(screen.getByText("AR")).toBeTruthy();
    expect(screen.getByLabelText("Arjun R.")).toBeTruthy();
  });
});

describe("Banner", () => {
  it("shows its message", async () => {
    await renderThemed(<Banner tone="attention" message="Two documents need action." />);
    expect(screen.getByText("Two documents need action.")).toBeTruthy();
  });
});

describe("Row", () => {
  it("is a button with title and meta when it can be pressed", async () => {
    const onPress = jest.fn();
    await renderThemed(<Row title="Highway Outlet" meta="NH-48, Gurugram" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Highway Outlet, NH-48, Gurugram" }));
    expect(onPress).toHaveBeenCalled();
  });

  it("is plain content without an action", async () => {
    await renderThemed(<Row title="City Outlet" meta="Pune" />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("City Outlet")).toBeTruthy();
  });
});

describe("TabBar", () => {
  const items = [
    { key: "availability", label: "Availability", icon: "pump" },
    { key: "checklist", label: "Checklist", icon: "checklist" },
    { key: "attendance", label: "Attendance", icon: "clock" },
  ] as const;

  it("marks the active tab and switches on press", async () => {
    const onChange = jest.fn();
    await renderThemed(<TabBar items={items} active="availability" onChange={onChange} />);

    expect(screen.getByRole("tab", { name: "Availability" }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    await fireEvent.press(screen.getByRole("tab", { name: "Checklist" }));
    expect(onChange).toHaveBeenCalledWith("checklist");
  });
});

describe("Toast", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("renders nothing while hidden", async () => {
    await renderThemed(<Toast visible={false} title="Saved" onHide={jest.fn()} />);
    expect(screen.queryByText("Saved")).toBeNull();
  });

  it("announces itself and hides after 2.4 seconds", async () => {
    const onHide = jest.fn();
    await renderThemed(
      <Toast visible title="Availability saved" message="Visible to your manager" onHide={onHide} />,
    );

    expect(screen.getByRole("alert", { name: "Availability saved", hidden: true })).toBeTruthy();
    expect(screen.getByText("Visible to your manager", { includeHiddenElements: true })).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(2399);
    });
    expect(onHide).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(onHide).toHaveBeenCalledTimes(1);
  });
});

describe("Modal", () => {
  function Harness({ onClose }: { onClose: () => void }) {
    const [open] = useState(true);
    return (
      <Modal visible={open} title="Add outlet" onClose={onClose}>
        <Banner message="Name your outlet." />
      </Modal>
    );
  }

  it("shows a titled dialog that can be closed", async () => {
    const onClose = jest.fn();
    await renderThemed(<Harness onClose={onClose} />);

    expect(screen.getByRole("header", { name: "Add outlet" })).toBeTruthy();
    expect(screen.getByText("Name your outlet.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when closed", async () => {
    await renderThemed(
      <Modal visible={false} title="Hidden" onClose={jest.fn()}>
        <Banner message="Nope" />
      </Modal>,
    );
    expect(screen.queryByText("Hidden")).toBeNull();
  });
});

describe("icon set", () => {
  it("has a drawable path for every icon", () => {
    for (const [name, path] of Object.entries(ICONS)) {
      expect({ name, ok: path.trim().startsWith("M") }).toEqual({ name, ok: true });
    }
  });
});
