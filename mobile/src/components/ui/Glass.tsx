import { BlurView } from "expo-blur";
import { StyleSheet, View, type ViewProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing } from "@/theme/tokens";

interface GlassProps extends ViewProps {
  dense?: boolean;
  padded?: boolean;
}

/** Translucent card: blur, tinted fill and a 1px glass border. */
export function Glass({ dense = false, padded = true, style, children, ...rest }: GlassProps) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        { borderColor: dense ? colors.glassDenseBorder : colors.glassBorder },
        style,
      ]}
    >
      <BlurView
        intensity={dense ? 40 : 24}
        tint={colors.scheme}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: dense ? colors.glassDense : colors.glass },
        ]}
        pointerEvents="none"
      />
      <View style={padded ? styles.padded : undefined}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.tile, borderWidth: 1, overflow: "hidden" },
  padded: { padding: spacing.lg },
});
