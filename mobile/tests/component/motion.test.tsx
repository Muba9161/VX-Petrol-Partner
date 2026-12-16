import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useState, type ReactElement } from "react";
import { AccessibilityInfo, Animated, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { Button, FadeIn, Tabs, ThemeToggle } from "@/components/ui";
import { SCREEN_TRANSITION } from "@/theme/screen-transition";
import { THEME_BLUR_IN_MS, THEME_BLUR_OUT_MS, ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { darkColors, lightColors, motion } from "@/theme/tokens";

function reduceMotion(enabled: boolean) {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(enabled);
}

/** Renders inside the theme and lets the reduced-motion check settle. */
async function renderThemed(ui: ReactElement) {
  const view = await render(<ThemeProvider>{ui}</ThemeProvider>);
  await act(async () => {
    await Promise.resolve();
  });
  return view;
}

function SchemeLabel() {
  const { colors } = useTheme();
  return <Text>{`Scheme: ${colors.scheme}`}</Text>;
}

/** The opacity of the nearest view above `node` that sets one. */
function fadeOpacity(node: ReturnType<typeof screen.getByText>): unknown {
  for (let current: typeof node | null = node.parent; current; current = current.parent) {
    const style = StyleSheet.flatten(current.props.style as StyleProp<ViewStyle>);
    if (style && "opacity" in style) return style.opacity;
  }
  return undefined;
}

/** The scale values a press animated to, read from the Animated.timing calls. */
function timingTargets(spy: jest.SpyInstance): number[] {
  return spy.mock.calls.map((call) => (call[1] as { toValue: number }).toValue);
}

beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion(false);
  // The test phone reports a light theme, so the app starts light.
});
afterEach(() => jest.useRealTimers());

describe("Theme change", () => {
  /** Holds each animation until the test finishes it, to check what happens in between. */
  function holdAnimations() {
    const held: { config: Animated.TimingAnimationConfig; finish: () => void }[] = [];
    jest.spyOn(Animated, "timing").mockImplementation((value, config) => {
      const animation = {
        start: (done?: (result: { finished: boolean }) => void) => {
          held.push({
            config,
            // Lands on the end value, as a finished animation would, then reports back.
            finish: () => {
              if (value instanceof Animated.Value && typeof config.toValue === "number") value.setValue(config.toValue);
              done?.({ finished: true });
            },
          });
        },
        stop: () => undefined,
        reset: () => undefined,
      };
      return animation as unknown as Animated.CompositeAnimation;
    });
    return held;
  }

  /** The blur layer; it is hidden from screen readers, so the lookup includes hidden elements. */
  function veil() {
    return screen.queryByTestId("theme-veil", { includeHiddenElements: true });
  }

  /** The new theme's colour over the blur, as currently drawn. */
  function wash() {
    const node = screen.getByTestId("theme-veil-wash", { includeHiddenElements: true });
    return StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>);
  }

  /** Lets the next animation frame run. */
  async function nextFrame() {
    await act(async () => jest.advanceTimersByTime(20));
  }

  it("blurs into the new theme, then brings the screen back into focus", async () => {
    await renderThemed(
      <>
        <ThemeToggle />
        <SchemeLabel />
      </>,
    );
    const held = holdAnimations();

    await fireEvent.press(screen.getByRole("button", { name: "Switch to dark mode" }));
    // The blur fades in over the old theme, starting clear, in the new theme's colour.
    expect(held[0]!.config).toMatchObject({ toValue: 1, duration: THEME_BLUR_IN_MS });
    expect(veil()).toBeTruthy();
    expect(wash()).toMatchObject({ backgroundColor: darkColors.bg, opacity: 0 });
    expect(screen.getByText("Scheme: light")).toBeTruthy();

    // At the peak the colour covers the screen completely, and the theme switches under it.
    await act(async () => held[0]!.finish());
    expect(wash()).toMatchObject({ opacity: 1 });
    expect(screen.getByText("Scheme: dark")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeTruthy();

    // The screen comes back only once the new theme has had a frame to be drawn.
    const isFocus = (h: (typeof held)[number]) => h.config.toValue === 0 && h.config.duration === THEME_BLUR_OUT_MS;
    expect(held.some(isFocus)).toBe(false);
    await nextFrame();
    const focus = held.find(isFocus);
    expect(focus).toBeTruthy();
    expect(THEME_BLUR_IN_MS + THEME_BLUR_OUT_MS).toBe(motion.theme);
    await act(async () => focus!.finish());
    expect(veil()).toBeNull();
  });

  it("ignores a second tap while the change is still running", async () => {
    await renderThemed(
      <>
        <ThemeToggle />
        <SchemeLabel />
      </>,
    );
    const held = holdAnimations();
    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });

    await fireEvent.press(toggle);
    await fireEvent.press(toggle);
    expect(held).toHaveLength(1);

    await act(async () => held[0]!.finish());
    expect(screen.getByText("Scheme: dark")).toBeTruthy();
  });

  it("can switch back once the first change has finished", async () => {
    await renderThemed(
      <>
        <ThemeToggle />
        <SchemeLabel />
      </>,
    );
    const held = holdAnimations();

    // Finishes the latest blur step: in goes to 1 and out to 0 (the icon's own spin is held too).
    const finishLast = async (toValue: 0 | 1) => {
      const duration = toValue === 1 ? THEME_BLUR_IN_MS : THEME_BLUR_OUT_MS;
      const step = held.filter((h) => h.config.toValue === toValue && h.config.duration === duration).at(-1);
      await act(async () => step!.finish());
    };

    await fireEvent.press(screen.getByRole("button", { name: "Switch to dark mode" }));
    await finishLast(1);
    await nextFrame();
    await finishLast(0);
    await fireEvent.press(screen.getByRole("button", { name: "Switch to light mode" }));
    await finishLast(1);

    expect(screen.getByText("Scheme: light")).toBeTruthy();
  });

  it("switches straight away with reduced motion", async () => {
    reduceMotion(true);
    await renderThemed(
      <>
        <ThemeToggle />
        <SchemeLabel />
      </>,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(screen.getByText("Scheme: dark")).toBeTruthy();
    expect(veil()).toBeNull();
  });
});

describe("Theme toggle look", () => {
  /** The toggle's frosted layer and its top light, as drawn. */
  function glassLayers() {
    const style = (id: string) =>
      StyleSheet.flatten(screen.getByTestId(id, { includeHiddenElements: true }).props.style as StyleProp<ViewStyle>);
    return { glass: style("theme-toggle-glass"), sheen: style("theme-toggle-sheen") };
  }

  it("is frosted glass in the theme's own glass colours, in both modes", async () => {
    reduceMotion(true);
    await renderThemed(<ThemeToggle />);

    for (const [colors, next] of [
      [lightColors, "Switch to dark mode"],
      [darkColors, "Switch to light mode"],
    ] as const) {
      const { glass, sheen } = glassLayers();
      expect(glass).toMatchObject({
        backgroundColor: colors.glass,
        borderColor: colors.glassBorder,
        boxShadow: `inset 0 1px 0 ${colors.glassHighlight}`,
        overflow: "hidden",
      });
      expect(sheen).toMatchObject({ backgroundImage: expect.stringContaining(colors.glassHighlight) });
      const button = StyleSheet.flatten(screen.getByRole("button", { name: next }).props.style as StyleProp<ViewStyle>);
      expect(button).toMatchObject({ boxShadow: colors.controlShadow, width: 44, height: 44 });
      await fireEvent.press(screen.getByRole("button", { name: next }));
    }
  });
});

describe("Press feedback", () => {
  it("eases a button down while held and back on release", async () => {
    const timing = jest.spyOn(Animated, "timing");
    const onPress = jest.fn();
    await renderThemed(<Button label="Save" onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Save" });

    await fireEvent(button, "pressIn");
    await fireEvent(button, "pressOut");
    await fireEvent.press(button);

    expect(timingTargets(timing)).toEqual(expect.arrayContaining([0.98, 1]));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not move with reduced motion, but still works", async () => {
    reduceMotion(true);
    const timing = jest.spyOn(Animated, "timing");
    const onPress = jest.fn();
    await renderThemed(<Button label="Save" onPress={onPress} />);
    timing.mockClear();

    const button = screen.getByRole("button", { name: "Save" });
    await fireEvent(button, "pressIn");
    await fireEvent(button, "pressOut");
    await fireEvent.press(button);

    expect(timing).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("keeps a disabled button unpressable", async () => {
    const onPress = jest.fn();
    await renderThemed(<Button label="Save" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe("Content fade-in", () => {
  it("fades new content in over the state-change timing", async () => {
    const timing = jest.spyOn(Animated, "timing");
    await renderThemed(
      <FadeIn>
        <Text>New section</Text>
      </FadeIn>,
    );

    expect(screen.getByText("New section")).toBeTruthy();
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: motion.state }));
  });

  it("shows content at once with reduced motion", async () => {
    reduceMotion(true);
    await renderThemed(
      <FadeIn>
        <Text>New section</Text>
      </FadeIn>,
    );
    expect(fadeOpacity(screen.getByText("New section"))).toBe(1);
  });
});

describe("Sliding tab highlight", () => {
  const OPTIONS = [
    { value: "a", label: "First" },
    { value: "b", label: "Second" },
  ] as const;

  function Picker() {
    const [value, setValue] = useState<"a" | "b">("a");
    return <Tabs options={OPTIONS} value={value} onChange={setValue} />;
  }

  async function measureTabs() {
    await fireEvent(screen.getByRole("tab", { name: "First" }), "layout", {
      nativeEvent: { layout: { x: 4, y: 4, width: 100, height: 44 } },
    });
    await fireEvent(screen.getByRole("tab", { name: "Second" }), "layout", {
      nativeEvent: { layout: { x: 108, y: 4, width: 120, height: 44 } },
    });
  }

  it("slides to the chosen tab and keeps the choice accessible", async () => {
    await renderThemed(<Picker />);
    await measureTabs();
    const timing = jest.spyOn(Animated, "timing");

    await fireEvent.press(screen.getByRole("tab", { name: "Second" }));

    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 108, duration: motion.state }));
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 120 }));
    expect(screen.getByRole("tab", { name: "Second" }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it("jumps with reduced motion", async () => {
    reduceMotion(true);
    await renderThemed(<Picker />);
    await measureTabs();
    const timing = jest.spyOn(Animated, "timing");

    await fireEvent.press(screen.getByRole("tab", { name: "Second" }));

    expect(timing.mock.calls.filter((call) => (call[1] as { toValue: number }).toValue === 108)).toHaveLength(0);
    expect(screen.getByRole("tab", { name: "Second" }).props.accessibilityState).toMatchObject({ selected: true });
  });
});

describe("Screen transition", () => {
  it("fades over the state-change timing and lifts the incoming screen", () => {
    expect(SCREEN_TRANSITION.animation).toBe("fade");
    expect(SCREEN_TRANSITION.transitionSpec).toMatchObject({ animation: "timing", config: { duration: motion.state } });

    const progress = new Animated.Value(0);
    const style = SCREEN_TRANSITION.sceneStyleInterpolator!({ current: { progress } }).sceneStyle as {
      opacity: Animated.AnimatedInterpolation<number>;
    };
    expect(style.opacity).toBeTruthy();
  });
});
