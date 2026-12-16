import type { BottomTabNavigationOptions } from "expo-router/js-tabs";
import { EASE_OUT } from "./easing";
import { motion } from "./tokens";

/** How far a screen rises as it fades in. */
const RISE = 10;

/**
 * Tab switches (design system, section 13): the new screen fades in and lifts slightly over the
 * state-change timing; the old one fades out. With reduced motion the app passes "none" instead.
 */
export const SCREEN_TRANSITION: Pick<BottomTabNavigationOptions, "animation" | "transitionSpec" | "sceneStyleInterpolator"> = {
  animation: "fade",
  transitionSpec: { animation: "timing", config: { duration: motion.state, easing: EASE_OUT } },
  sceneStyleInterpolator: ({ current }) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }),
      transform: [
        { translateY: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [RISE, 0, RISE] }) },
      ],
    },
  }),
};
