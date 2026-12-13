import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii } from "@/theme/tokens";
import { Icon } from "./Icon";

const SIZE = 84;
const ICON = 40;
const ICON_OFFSET = (SIZE - ICON) / 2;
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
const EASE_IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

/**
 * The glass brand mark: it scales in with a slight tilt, then amber liquid fills it from the
 * bottom with a sloshing surface, and the pump icon turns dark as the liquid reaches it.
 */
export function SplashMark() {
  const { colors } = useTheme();
  const [enter] = useState(() => new Animated.Value(0));
  const [fill] = useState(() => new Animated.Value(0));
  const [slosh] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const entrance = Animated.timing(enter, {
      toValue: 1,
      duration: 800,
      easing: EASE_OUT,
      useNativeDriver: true,
    });
    const rise = Animated.timing(fill, {
      toValue: 1,
      duration: 1500,
      delay: 300,
      easing: EASE_IN_OUT,
      useNativeDriver: false,
    });
    const sway = Animated.loop(
      Animated.sequence([
        Animated.timing(slosh, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(slosh, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    entrance.start();
    rise.start();
    sway.start();
    return () => {
      entrance.stop();
      rise.stop();
      sway.stop();
    };
  }, [enter, fill, slosh]);

  const liquidHeight = fill.interpolate({ inputRange: [0, 1], outputRange: [0, SIZE] });

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.mark,
        {
          backgroundColor: colors.glass,
          borderColor: colors.glassBorder,
          boxShadow: colors.glassShadow,
          opacity: enter,
          transform: [
            { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
            { rotate: enter.interpolate({ inputRange: [0, 1], outputRange: ["-8deg", "0deg"] }) },
          ],
        },
      ]}
    >
      <Animated.View style={[styles.liquid, { height: liquidHeight, backgroundColor: colors.accent }]}>
        <Animated.View
          style={[
            styles.surface,
            {
              backgroundColor: colors.accent,
              transform: [
                { translateX: slosh.interpolate({ inputRange: [0, 1], outputRange: [-10, 10] }) },
              ],
            },
          ]}
        />
      </Animated.View>
      <View style={styles.iconBase}>
        <Icon name="pump" size={ICON} color={colors.strong} />
      </View>
      <Animated.View style={[styles.ink, { height: liquidHeight }]}>
        <View style={styles.iconInk}>
          <Icon name="pump" size={ICON} color={colors.onAccent} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  mark: {
    width: SIZE,
    height: SIZE,
    borderRadius: 26,
    borderWidth: 1,
    overflow: "hidden",
  },
  liquid: { position: "absolute", left: 0, right: 0, bottom: 0 },
  surface: {
    position: "absolute",
    top: -6,
    left: "-25%",
    width: "150%",
    height: 12,
    borderRadius: radii.pill,
  },
  iconBase: { position: "absolute", left: ICON_OFFSET, top: ICON_OFFSET },
  ink: { position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" },
  iconInk: { position: "absolute", left: ICON_OFFSET, bottom: ICON_OFFSET },
});
