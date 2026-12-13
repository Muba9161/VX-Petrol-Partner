import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { useReducedMotion } from "@/theme/useReducedMotion";
import { Glow } from "./Glow";

const DRIFT_MS = 24_000;

/** The web app's phone glows: amber top left, teal lower right, drifting slowly (still under reduced motion). */
export function AmbientBackground() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [drift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      drift.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: DRIFT_MS / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: DRIFT_MS / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift, reduced]);

  const move = (distance: number) => drift.interpolate({ inputRange: [0, 1], outputRange: [0, distance] });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Glow size={300} color={colors.orb1} opacity={0.22} style={{ left: -120, top: -90 }} translate={{ x: move(30), y: move(-30) }} />
      <Glow size={320} color={colors.orb2} opacity={0.18} style={{ right: -140, top: 420 }} translate={{ x: move(-20), y: move(20) }} />
    </View>
  );
}
