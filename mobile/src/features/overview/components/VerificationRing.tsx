import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { AppText } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";

const SIZE = 104;
const STROKE = 10;
const RADIUS = (SIZE - STROKE) / 2 - 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** "3/8 verified" ring from the prototype's Verification card. Teal when everything is verified. */
export function VerificationRing({ verified, total }: { verified: number; total: number }) {
  const { colors } = useTheme();
  const share = total === 0 ? 0 : verified / total;
  const complete = total > 0 && verified === total;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${verified} of ${total} documents verified`}
      style={styles.wrap}
    >
      <Svg width={SIZE} height={SIZE}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={colors.track} strokeWidth={STROKE} fill="none" />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          stroke={complete ? colors.ok : colors.accent}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          strokeDashoffset={CIRCUMFERENCE * (1 - share)}
          fill="none"
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </Svg>
      <View style={styles.centre} importantForAccessibility="no-hide-descendants">
        <AppText variant="heading" style={styles.count}>
          {`${verified}/${total}`}
        </AppText>
        <AppText variant="meta">verified</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE },
  centre: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", gap: 2 },
  count: { fontFamily: fonts.display, fontSize: 24, lineHeight: 26 },
});
