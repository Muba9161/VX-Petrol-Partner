import { Easing } from "react-native";

/** The design system's curves (section 13): `--ease` for state changes, `--ease-out` for entrances. */
export const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
