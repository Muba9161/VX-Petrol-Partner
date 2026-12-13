import { act, render, screen } from "@testing-library/react-native";
import { useState, type ReactElement } from "react";
import { AccessibilityInfo } from "react-native";
import { Splash, SPLASH_MIN_MS } from "@/components/ui";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { StartupSplash } from "@/features/auth/StartupSplash";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { makeService } from "../helpers/fake-auth";

const EXIT_MS = 550;

function reduceMotion(enabled: boolean) {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(enabled);
}

async function renderThemed(ui: ReactElement) {
  const view = await render(<ThemeProvider>{ui}</ThemeProvider>);
  await act(async () => {
    await Promise.resolve();
  });
  return view;
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion(false);
});
afterEach(() => jest.useRealTimers());

describe("Splash", () => {
  it("shows the brand name, the tagline and a loading label", async () => {
    await renderThemed(<Splash ready={false} onDone={jest.fn()} />);

    expect(screen.getByRole("progressbar", { name: "Loading Petrol Partner" })).toBeTruthy();
    expect(screen.getByText("Petrol")).toBeTruthy();
    expect(screen.getByText("Partner")).toBeTruthy();
    expect(screen.getByText("For fuel station teams across India")).toBeTruthy();
  });

  it("plays for at least 2.5 seconds even when the app is ready at once", async () => {
    const onDone = jest.fn();
    await renderThemed(<Splash ready onDone={onDone} />);

    await advance(SPLASH_MIN_MS - 100);
    expect(onDone).not.toHaveBeenCalled();

    await advance(100);
    await advance(EXIT_MS + 100);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("waits for the app to be ready and then fades out", async () => {
    const onDone = jest.fn();
    const view = await renderThemed(<Splash ready={false} onDone={onDone} />);

    await advance(SPLASH_MIN_MS + 5000);
    await advance(EXIT_MS + 100);
    expect(onDone).not.toHaveBeenCalled();

    await view.rerender(
      <ThemeProvider>
        <Splash ready onDone={onDone} />
      </ThemeProvider>,
    );
    await advance(EXIT_MS + 100);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("never plays when the phone asks for reduced motion", async () => {
    reduceMotion(true);
    const onDone = jest.fn();
    await renderThemed(<Splash ready={false} onDone={onDone} />);

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Petrol")).toBeNull();
    expect(screen.queryByText("For fuel station teams across India")).toBeNull();
  });
});

describe("StartupSplash", () => {
  function Harness({ service }: { service: ReturnType<typeof makeService>["service"] }) {
    const [mounted] = useState(true);
    return mounted ? (
      <AuthProvider service={service}>
        <StartupSplash />
      </AuthProvider>
    ) : null;
  }

  it("stays up until the saved session has been checked, then leaves", async () => {
    const { service, storage } = makeService();
    let finishCheck: (token: string | null) => void = () => undefined;
    storage.getFingerprint.mockResolvedValue({ enabled: false, deviceId: null });
    storage.getSessionToken.mockReturnValue(
      new Promise<string | null>((resolve) => {
        finishCheck = resolve;
      }),
    );
    await renderThemed(<Harness service={service} />);

    await advance(SPLASH_MIN_MS + 3000);
    await advance(EXIT_MS + 100);
    expect(screen.getByText("Petrol")).toBeTruthy();

    await act(async () => {
      finishCheck(null);
      await Promise.resolve();
    });
    await advance(EXIT_MS + 100);
    expect(screen.queryByText("Petrol")).toBeNull();
  });

  it("plays only once: it does not come back after it has left", async () => {
    const { service } = makeService();
    await renderThemed(<Harness service={service} />);

    await advance(SPLASH_MIN_MS);
    await advance(EXIT_MS + 200);
    expect(screen.queryByText("Petrol")).toBeNull();

    await advance(10_000);
    expect(screen.queryByText("Petrol")).toBeNull();
  });
});
