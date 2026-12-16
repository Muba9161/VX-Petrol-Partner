import { StyleSheet, View } from "react-native";
import { AppText } from "@/components/ui";
import { useActiveOutlet } from "@/features/outlets/ActiveOutletProvider";
import { OutletSwitcher } from "@/features/outlets/OutletSwitcher";

interface ScreenHeaderProps {
  title: string;
  lead: string;
  leadWithOutlet?: boolean;
  /** Small uppercase label above the title, such as "Overview". */
  kicker?: string;
}

/** Title, one line of help (led by the outlet name) and the outlet pills. */
export function ScreenHeader({ title, lead, leadWithOutlet = true, kicker }: ScreenHeaderProps) {
  const { outlet } = useActiveOutlet();
  return (
    <View style={styles.header}>
      {kicker ? <AppText variant="kicker">{kicker}</AppText> : null}
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText variant="lead">{leadWithOutlet && outlet ? `${outlet.label} · ${lead}` : lead}</AppText>
      <OutletSwitcher />
    </View>
  );
}

const styles = StyleSheet.create({ header: { gap: 6 } });
