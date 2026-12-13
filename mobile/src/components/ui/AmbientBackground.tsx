import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { useReducedMotion } from "@/theme/useReducedMotion";

interface OrbProps {
  size: number;
  color: string;
  opacity: number;
  position: { left?: number; right?: number; top?: number; bottom?: number };
  delay: number;
}

const DRIFT_MS = 24_000;

function Orb({ size, color, opacity, position, delay }: OrbProps) {
  const reduced = useReducedMotion();
  const [drift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      drift.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: DRIFT_MS / 2,
          delay,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: DRIFT_MS / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift, reduced, delay]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.orb,
        position,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          opacity,
          filter: [{ blur: 80 }],
          transform: [
            { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, 30] }) },
            { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -30] }) },
          ],
        },
      ]}
    />
  );
}

/** Three soft colour glows behind the content, drifting slowly (still under reduced motion). */
export function AmbientBackground() {
  const { colors } = useTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Orb size={300} color={colors.orb1} opacity={0.24} position={{ left: -120, top: -90 }} delay={0} />
      <Orb size={320} color={colors.orb2} opacity={0.2} position={{ right: -150, top: 400 }} delay={8000} />
      <Orb size={240} color={colors.orb1} opacity={0.12} position={{ left: -60, bottom: -80 }} delay={15000} />
    </View>
  );
}

const styles = StyleSheet.create({ orb: { position: "absolute" } });
