import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { useReducedMotion } from "@/theme/useReducedMotion";

interface ProgressBarProps {
  /** 0 to 100. */
  percent: number;
  complete?: boolean;
  label: string;
}

/** 6px track with a fill that grows over 1.2 seconds (instant under reduced motion). */
export function ProgressBar({ percent, complete = false, label }: ProgressBarProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, percent));
  const [width] = useState(() => new Animated.Value(clamped));

  useEffect(() => {
    if (reduced) {
      width.setValue(clamped);
      return;
    }
    Animated.timing(width, {
      toValue: clamped,
      duration: 1200,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: false,
    }).start();
  }, [clamped, reduced, width]);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      style={[styles.track, { backgroundColor: colors.track }]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            backgroundColor: complete ? colors.ok : colors.accent,
            width: width.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] }),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 6, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 6 },
});
