import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { MIN_TOUCH, motion, radii } from "@/theme/tokens";
import { useReducedMotion } from "@/theme/useReducedMotion";

const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 30;
const KNOB = 22;
const TRAVEL = 22;

interface SwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}

/** 52x30 amber switch with a white knob, inside a 44x44 touch target. */
export function Switch({ value, onValueChange, label, disabled = false }: SwitchProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [position] = useState(() => new Animated.Value(value ? TRAVEL : 0));

  useEffect(() => {
    const toValue = value ? TRAVEL : 0;
    if (reduced) {
      position.setValue(toValue);
      return;
    }
    Animated.timing(position, {
      toValue,
      duration: motion.state,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [value, reduced, position]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={styles.hit}
    >
      <Animated.View
        style={[
          styles.track,
          {
            backgroundColor: value ? colors.accent : colors.off,
            borderColor: value ? colors.accent : colors.ghostBorder,
          },
          disabled && styles.disabled,
        ]}
      >
        <Animated.View style={[styles.knob, { transform: [{ translateX: position }] }]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: { minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, alignItems: "center", justifyContent: "center" },
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
  },
  knob: {
    position: "absolute",
    top: 3,
    left: 3,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: "#FFFFFF",
    boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
  },
  disabled: { opacity: 0.72 },
});
