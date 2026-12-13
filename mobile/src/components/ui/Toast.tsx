import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { useReducedMotion } from "@/theme/useReducedMotion";
import { AppText } from "./AppText";
import { Glass } from "./Glass";
import { Icon } from "./Icon";

const AUTO_HIDE_MS = 2400;

interface ToastProps {
  visible: boolean;
  title: string;
  message?: string;
  onHide: () => void;
}

/** Confirmation at the top of the screen. Hides itself after 2.4 seconds. */
export function Toast({ visible, title, message, onHide }: ToastProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!visible) {
      progress.setValue(0);
      return undefined;
    }
    if (reduced) {
      progress.setValue(1);
    } else {
      Animated.timing(progress, {
        toValue: 1,
        duration: 450,
        easing: Easing.bezier(0.2, 0.8, 0.2, 1),
        useNativeDriver: true,
      }).start();
    }
    const timer = setTimeout(onHide, AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [visible, reduced, progress, onHide]);

  if (!visible) return null;

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.wrap,
        {
          top: insets.top + 12,
          opacity: progress,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) },
          ],
        },
      ]}
    >
      <Glass dense padded={false} radius={radii.toast}>
        <View style={styles.row}>
          <View style={[styles.badge, { backgroundColor: colors.success.bg, borderColor: colors.success.border }]}>
            <Icon name="check" size={16} color={colors.success.text} />
          </View>
          <View style={styles.text}>
            <AppText variant="body" accessibilityRole="alert" style={styles.title}>
              {title}
            </AppText>
            {message ? <AppText variant="meta">{message}</AppText> : null}
          </View>
        </View>
      </Glass>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 18, right: 18, zIndex: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 13, paddingHorizontal: 16 },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1 },
  title: { fontFamily: fonts.bodySemiBold },
});
