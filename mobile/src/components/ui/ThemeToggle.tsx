import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { MIN_TOUCH } from "@/theme/tokens";
import { useReducedMotion } from "@/theme/useReducedMotion";
import { Icon } from "./Icon";

/** 44px round toggle: a sun in dark mode, a moon in light mode, swapping with a quarter turn. */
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dark ? "Switch to light mode" : "Switch to dark mode"}
      onPress={toggleTheme}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.ghost, borderColor: colors.ghostBorder },
        pressed && styles.pressed,
      ]}
    >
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { transform: [{ scale: 0.95 }] },
});
