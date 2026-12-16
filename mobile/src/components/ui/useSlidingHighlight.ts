import { useEffect, useRef, useState } from "react";
import { Animated, type LayoutRectangle } from "react-native";
import { EASE } from "@/theme/easing";
import { motion } from "@/theme/tokens";
import { useReducedMotion } from "@/theme/useReducedMotion";

/** Moves the highlight's left edge and width to the chosen tab. */
export function useSlidingHighlight(target: LayoutRectangle | undefined) {
  const reduced = useReducedMotion();
  const [left] = useState(() => new Animated.Value(0));
  const [width] = useState(() => new Animated.Value(0));
  const placed = useRef(false);

  useEffect(() => {
    if (!target) return;
    // The first placement and reduced motion jump; later changes slide.
    if (!placed.current || reduced) {
      left.setValue(target.x);
      width.setValue(target.width);
      placed.current = true;
      return;
    }
    const animation = Animated.parallel([
      Animated.timing(left, { toValue: target.x, duration: motion.state, easing: EASE, useNativeDriver: false }),
      Animated.timing(width, { toValue: target.width, duration: motion.state, easing: EASE, useNativeDriver: false }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [target, reduced, left, width]);

  return { left, width };
}

