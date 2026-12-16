import { BlurView } from "expo-blur";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { MIN_TOUCH } from "@/theme/tokens";
import { useReducedMotion } from "@/theme/useReducedMotion";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";

/**
 * 44px round frosted-glass toggle: a sun in dark mode, a moon in light mode, swapping with a
 * quarter turn. Blurred backdrop, glass tint, a soft light falling from the top and a glass rim
 * with a shadow underneath for depth, all from the theme's glass colours.
 */
export function ThemeToggle() {
  const { colors, toggleTheme } = useTheme();
  const reduced = useReducedMotion();
  const dark = colors.scheme === "dark";
  const [swap] = useState(() => new Animated.Value(1));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) return;
    swap.setValue(0);
    Animated.timing(swap, {
      toValue: 1,
      duration: 500,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [dark, reduced, swap]);

  return (
    <PressableScale
      pressedScale={0.95}
      accessibilityRole="button"
      accessibilityLabel={dark ? "Switch to light mode" : "Switch to dark mode"}
      onPress={toggleTheme}
      style={[styles.button, { boxShadow: colors.controlShadow }]}
    >
      <View
        testID="theme-toggle-glass"
        pointerEvents="none"
        style={[
          styles.glass,
          { backgroundColor: colors.glass, borderColor: colors.glassBorder, boxShadow: `inset 0 1px 0 ${colors.glassHighlight}` },
        ]}
      >
        <BlurView intensity={35} tint={colors.scheme} style={StyleSheet.absoluteFill} />
        <View
          testID="theme-toggle-sheen"
          style={[
            StyleSheet.absoluteFill,
            { backgroundImage: `linear-gradient(180deg, ${colors.glassHighlight} 0%, transparent 62%)` },
          ]}
        />
      </View>
      <Animated.View
        style={{
          opacity: swap,
          transform: [
            { rotate: swap.interpolate({ inputRange: [0, 1], outputRange: ["-90deg", "0deg"] }) },
            { scale: swap.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
          ],
        }}
      >
        <Icon name={dark ? "sun" : "moon"} size={20} color={colors.text} />
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  // Clips the blur and the sheen to the circle; the shadow stays on the button so it isn't clipped.
  glass: {
    position: "absolute",
    inset: 0,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    overflow: "hidden",
  },
});
