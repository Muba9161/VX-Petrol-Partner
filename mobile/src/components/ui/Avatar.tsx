import { StyleSheet, View } from "react-native";
import { initials } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { AppText } from "./AppText";

interface AvatarProps {
  name: string;
  /** Position in a list; the three avatar tones are cycled in order. */
  index?: number;
  size?: number;
}

export function Avatar({ name, index = 0, size = 40 }: AvatarProps) {
  const { colors } = useTheme();
  const tone = colors.avatars[index % colors.avatars.length]!;
  return (
    <View
      accessibilityLabel={name}
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: tone.bg },
      ]}
    >
      <AppText variant="meta" style={[styles.initials, { color: tone.text }]}>
        {initials(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: "center", justifyContent: "center" },
  initials: { fontFamily: fonts.bodySemiBold, fontSize: 13.5 },
});
