import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { spacing } from "@/theme/tokens";

/** Page canvas: themed background, soft ambient glows, safe areas and a 16px gutter. */
export function Screen({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View
        pointerEvents="none"
        style={[styles.orb, styles.orbTop, { backgroundColor: colors.orb1 }]}
      />
      <View
        pointerEvents="none"
        style={[styles.orb, styles.orbBottom, { backgroundColor: colors.orb2 }]}
      />
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.xl,
          paddingHorizontal: spacing.lg,
          gap: spacing.lg,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  orb: { position: "absolute", width: 320, height: 320, borderRadius: 160, opacity: 0.18 },
  orbTop: { top: -120, right: -100 },
  orbBottom: { bottom: -140, left: -120 },
});
