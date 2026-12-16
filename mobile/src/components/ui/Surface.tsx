import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii } from "@/theme/tokens";

/** A quiet panel inside a card, like `.surf` in the prototype: a list cell or a short note. */
export function Surface({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.surface, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { gap: 8, padding: 14, borderRadius: radii.row, borderWidth: 1 },
});
