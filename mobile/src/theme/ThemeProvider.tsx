import { BlurTargetView, BlurView } from "expo-blur";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Animated, StyleSheet, useColorScheme, View } from "react-native";
import { EASE } from "./easing";
import { loadThemeChoice, saveThemeChoice } from "./theme-preference";
import { darkColors, lightColors, motion, type ThemeColors } from "./tokens";
import { useReducedMotion } from "./useReducedMotion";

export type ThemePreference = "system" | "light" | "dark";
type Scheme = "light" | "dark";

interface ThemeContextValue {
  colors: ThemeColors;
  preference: ThemePreference;
  /** Switches between light and dark, dissolving through a blur, and remembers the choice. */
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const COLORS: Record<Scheme, ThemeColors> = { light: lightColors, dark: darkColors };

/**
 * The theme change (0.6 s in all): the screen blurs, then fills with the new background colour.
 * The theme switches while the colour covers the screen completely, so the switch itself is never
 * seen, and the screen comes back through the blur into focus in the new theme.
 */
export const THEME_BLUR_IN_MS = motion.theme / 2;
export const THEME_BLUR_OUT_MS = motion.theme - THEME_BLUR_IN_MS;

/** How strongly the screen is blurred. */
const BLUR_INTENSITY = 60;
/** The blur leads in the first half; the colour builds up after it and covers the screen at the peak. */
const BLUR_STEPS = { inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] };
const WASH_STEPS = { inputRange: [0, 0.5, 1], outputRange: [0, 0.35, 1] };

/** Follows the phone's theme until the person picks one with the toggle, like the web app. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const reduced = useReducedMotion();
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [veilScheme, setVeilScheme] = useState<Scheme | null>(null);
  const [veil] = useState(() => new Animated.Value(0));
  const switching = useRef(false);
  // Set at the peak; the screen comes back into focus once the new theme has been drawn.
  const focusPending = useRef(false);
  // Android blurs only what sits inside this target.
  const blurTarget = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    let active = true;
    loadThemeChoice()
      .then((saved) => {
        if (active && saved) setPreference(saved);
      })
      .catch(() => {
        // No saved choice can be read, so the app keeps following the phone.
      });
    return () => {
      active = false;
    };
  }, []);

  const scheme: Scheme = preference === "system" ? (systemScheme ?? "dark") : preference;

  const toggleTheme = useCallback(() => {
    if (switching.current) return;
    const next: Scheme = scheme === "dark" ? "light" : "dark";
    const apply = () => {
      setPreference(next);
      saveThemeChoice(next).catch(() => {
        // The switch still applies now; it just won't be remembered after a restart.
      });
    };
    if (reduced) {
      apply();
      return;
    }
    switching.current = true;
    veil.setValue(0);
    setVeilScheme(next);
    Animated.timing(veil, { toValue: 1, duration: THEME_BLUR_IN_MS, easing: EASE, useNativeDriver: true }).start(
      () => {
        focusPending.current = true;
        apply();
      },
    );
  }, [scheme, reduced, veil]);

  // Runs after the new theme is committed, then waits one more frame for it to be drawn, so the
  // veil never uncovers half-painted screens.
  useEffect(() => {
    if (!focusPending.current) return;
    focusPending.current = false;
    const frame = requestAnimationFrame(() => {
      Animated.timing(veil, { toValue: 0, duration: THEME_BLUR_OUT_MS, easing: EASE, useNativeDriver: true }).start(
        () => {
          setVeilScheme(null);
          switching.current = false;
        },
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [scheme, veil]);

  const value = useMemo<ThemeContextValue>(
    () => ({ colors: COLORS[scheme], preference, toggleTheme }),
    [scheme, preference, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={styles.root}>
        <BlurTargetView ref={blurTarget} style={styles.root}>
          {children}
        </BlurTargetView>
        {veilScheme ? <ThemeVeil scheme={veilScheme} opacity={veil} target={blurTarget} /> : null}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider.");
  return value;
}

/** A full-screen blur, then the new theme's background over it, both driven by `opacity` (0 to 1). */
function ThemeVeil({
  scheme,
  opacity,
  target,
}: {
  scheme: Scheme;
  opacity: Animated.Value;
  target: RefObject<ComponentRef<typeof View> | null>;
}) {
  return (
    <View
      testID="theme-veil"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: opacity.interpolate(BLUR_STEPS) }]}>
        <BlurView
          intensity={BLUR_INTENSITY}
          tint={scheme}
          blurTarget={target}
          blurMethod="dimezisBlurViewSdk31Plus"
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View
        testID="theme-veil-wash"
        style={[StyleSheet.absoluteFill, { backgroundColor: COLORS[scheme].bg, opacity: opacity.interpolate(WASH_STEPS) }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
