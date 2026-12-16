import { Pressable, StyleSheet, View } from "react-native";
import { AppText, Icon } from "@/components/ui";
import { useActiveOutlet } from "@/features/outlets/ActiveOutletProvider";
import { OutletSwitcher } from "@/features/outlets/OutletSwitcher";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, MIN_TOUCH } from "@/theme/tokens";

export interface BackLink {
  label: string;
  onPress: () => void;
}

interface ScreenHeaderProps {
  title: string;
  lead: string;
  leadWithOutlet?: boolean;
  /** Small uppercase label above the title, such as "Overview". */
  kicker?: string;
  /** A link back to the screen this one was opened from, such as "More". */
  back?: BackLink;
  /** The outlet pills. Off on screens about every outlet, as on the web Outlets page. */
  outletSwitcher?: boolean;
}

/** Title, one line of help (led by the outlet name) and the outlet pills. */
export function ScreenHeader({
  title,
  lead,
  leadWithOutlet = true,
  kicker,
  back,
  outletSwitcher = true,
}: ScreenHeaderProps) {
  const { colors } = useTheme();
  const { outlet } = useActiveOutlet();
  return (
    <View style={styles.header}>
      {back ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Back to ${back.label}`} onPress={back.onPress} style={styles.back}>
          <Icon name="back" size={16} color={colors.link} />
          <AppText variant="meta" color="link" style={styles.backText}>
            {back.label}
          </AppText>
        </Pressable>
      ) : null}
      {kicker ? <AppText variant="kicker">{kicker}</AppText> : null}
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="lead">{leadWithOutlet && outlet ? `${outlet.label} · ${lead}` : lead}</AppText>
      {outletSwitcher ? <OutletSwitcher /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6 },
  back: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: MIN_TOUCH, alignSelf: "flex-start" },
  backText: { fontFamily: fonts.bodySemiBold },
});
