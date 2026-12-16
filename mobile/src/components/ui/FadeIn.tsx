import { useEffect, useState, type ReactNode } from "react";
import { Animated, type StyleProp, type ViewStyle } from "react-native";
import { EASE_OUT } from "@/theme/easing";
import { motion } from "@/theme/tokens";
import { useReducedMotion } from "@/theme/useReducedMotion";

/** How far new content rises as it appears. */
const RISE = 8;

interface FadeInProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Fades and lifts its content in once when it appears. Give it a `key` that changes with the
 * section or outlet, and the new content eases in instead of popping. With reduced motion it is
 * shown straight away.
 */
export function FadeIn({ children, style }: FadeInProps) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: motion.state,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced]);

  const rise = progress.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] });
  return (
    <Animated.View style={[style, { opacity: reduced ? 1 : progress, transform: [{ translateY: reduced ? 0 : rise }] }]}>
      {children}
    </Animated.View>
  );
}
