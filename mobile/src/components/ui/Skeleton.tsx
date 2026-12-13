import { useEffect, useState } from "react";
import { Animated, type DimensionValue, StyleSheet } from "react-native";
import { useReducedMotion } from "@/theme/useReducedMotion";
import { useTheme } from "@/theme/ThemeProvider";
import { radii } from "@/theme/tokens";

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
}

/** Loading placeholder with a slow opacity pulse; static under reduced motion. */
export function Skeleton({ width = "100%", height = 16 }: SkeletonProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.6, duration: 1200, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.bar,
        {
          width,
          height,
          opacity,
          borderRadius: Math.min(radii.inner, height / 2),
          backgroundColor: colors.surface,
          borderColor: colors.surfaceBorder,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({ bar: { borderWidth: 1 } });
