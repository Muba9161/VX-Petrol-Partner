import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";

interface RowProps {
  title: string;
  meta?: string;
  icon?: IconName;
  /** Shown in place of the icon box, for example an avatar. */
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
}

/** List row: icon box, title and meta on the left, a chip or value on the right. */
export function Row({ title, meta, icon, leading, trailing, onPress }: RowProps) {
  const { colors } = useTheme();
  const content = (
    <>
      {leading}
      {icon && !leading ? (
        <View style={[styles.iconBox, { backgroundColor: colors.chip, borderColor: colors.chipBorder }]}>
          <Icon name={icon} size={20} color={colors.text} />
        </View>
      ) : null}
      <View style={styles.text}>
        <AppText variant="body" style={styles.title}>
          {title}
        </AppText>
        {meta ? <AppText variant="meta">{meta}</AppText> : null}
      </View>
      {trailing}
    </>
  );
  const style = [
    styles.row,
    { backgroundColor: colors.surface, borderColor: colors.surfaceBorder },
  ];

  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={meta ? `${title}, ${meta}` : title}
      onPress={onPress}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radii.row,
    borderWidth: 1,
  },
  pressed: { transform: [{ scale: 0.985 }] },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radii.icon,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bodyMedium },
});
