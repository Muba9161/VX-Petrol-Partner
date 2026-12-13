import { BlurView } from "expo-blur";
import { StyleSheet, View, type ViewProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii } from "@/theme/tokens";

interface GlassProps extends ViewProps {
  dense?: boolean;
  padded?: boolean;
  radius?: number;
}

/**
 * Translucent card: blurred backdrop, tinted fill, 1px glass border, a light edge along the top
 * and a soft drop shadow, like `.glass` / `.glass2` in the approved prototype.
 */
export function Glass({
  dense = false,
  padded = true,
  radius = radii.card,
  style,
  children,
  ...rest
}: GlassProps) {
  const { colors } = useTheme();
  return (
    <View {...rest} style={[{ borderRadius: radius, boxShadow: colors.glassShadow }, style]}>
      <View
        style={[
          styles.clip,
          {
            borderRadius: radius,
            borderColor: dense ? colors.glassDenseBorder : colors.glassBorder,
          },
        ]}
      >
        <BlurView
          intensity={dense ? 45 : 35}
          tint={colors.scheme}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: dense ? colors.glassDense : colors.glass,
              borderRadius: radius,
              boxShadow: `inset 0 1px 0 ${colors.glassHighlight}`,
            },
          ]}
          pointerEvents="none"
        />
        <View style={padded ? styles.padded : undefined}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { borderWidth: 1, overflow: "hidden" },
  padded: { padding: 18 },
});
