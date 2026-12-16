import { useState, type ComponentProps } from "react";
import { Animated, Pressable, type GestureResponderEvent, type StyleProp, type ViewStyle } from "react-native";
import { EASE } from "@/theme/easing";
import { motion } from "@/theme/tokens";
import { useReducedMotion } from "@/theme/useReducedMotion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Quick on the way in so a tap feels immediate, the full press timing on the way back. */
const PRESS_IN_MS = 120;

type PressableScaleProps = Omit<ComponentProps<typeof Pressable>, "style"> & {
  style?: StyleProp<ViewStyle>;
  /** How far the item shrinks while held, for example 0.98 for a wide button. */
  pressedScale?: number;
};

/**
 * A pressable that eases down while held and springs back on release, so taps feel physical.
 * With reduced motion it does not move at all.
 */
export function PressableScale({ pressedScale = 0.97, style, onPressIn, onPressOut, ...props }: PressableScaleProps) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));

  function animateTo(toValue: number, duration: number) {
    if (reduced) return;
    Animated.timing(scale, { toValue, duration, easing: EASE, useNativeDriver: true }).start();
  }

  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event: GestureResponderEvent) => {
        animateTo(pressedScale, PRESS_IN_MS);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        animateTo(1, motion.press);
        onPressOut?.(event);
      }}
      style={[style, { transform: [{ scale }] }]}
    />
  );
}
