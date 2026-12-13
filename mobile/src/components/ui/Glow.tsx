import { Animated, StyleSheet, type ViewStyle } from "react-native";

interface GlowProps {
  size: number;
  /** A #RRGGBB colour from the theme. */
  color: string;
  opacity: number;
  style?: ViewStyle;
  /** Optional drift: translate values driven by the caller. */
  translate?: { x: Animated.AnimatedInterpolation<number>; y: Animated.AnimatedInterpolation<number> };
}

function transparentVersion(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},0)`;
}

/** A soft round glow drawn as a radial gradient, so it looks the same on Android and iOS. */
export function Glow({ size, color, opacity, style, translate }: GlowProps) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.glow,
        {
          width: size,
          height: size,
          opacity,
          backgroundImage: `radial-gradient(circle, ${color} 0%, ${transparentVersion(color)} 70%)`,
          transform: translate ? [{ translateX: translate.x }, { translateY: translate.y }] : undefined,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({ glow: { position: "absolute" } });
