import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";
import { AmbientBackground } from "./AmbientBackground";

/** Space kept free at the bottom so content scrolls clear of the floating tab bar. */
const TAB_BAR_CLEARANCE = 124;

interface ScreenProps {
  children: ReactNode;
  withTabBar?: boolean;
}

/** Page canvas: themed background, ambient glows, safe areas and a 16px gutter. */
export function Screen({ children, withTabBar = false }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <AmbientBackground />
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.lg,
          paddingBottom: withTabBar ? TAB_BAR_CLEARANCE : insets.bottom + spacing.xl,
          paddingHorizontal: spacing.lg,
          gap: spacing.lg,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {withTabBar ? (
        <View
          pointerEvents="none"
          style={[
            styles.fade,
            { backgroundImage: `linear-gradient(180deg, ${colors.fadeStart} 0%, ${colors.fadeEnd} 78%)` },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Fades content out as it scrolls under the floating tab bar, as in the web app.
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 140 },
});
