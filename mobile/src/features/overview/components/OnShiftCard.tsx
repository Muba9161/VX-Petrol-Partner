import { StyleSheet, View } from "react-native";
import { AppText, Avatar } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import type { OnShiftPerson } from "../overview-model";
import { OverviewCard } from "./OverviewCard";

interface OnShiftCardProps {
  people: OnShiftPerson[];
  /** Staff assigned to the outlet. Null when the role cannot see the team list. */
  staffCount: number | null;
}

/** How many people are clocked in at the outlet right now, and the first three of them. */
export function OnShiftCard({ people, staffCount }: OnShiftCardProps) {
  const { colors } = useTheme();
  return (
    <OverviewCard kicker="On shift now">
      <View style={styles.count} accessible accessibilityLabel={countLabel(people.length, staffCount)}>
        <AppText variant="title" style={styles.number}>
          {String(people.length)}
        </AppText>
        <AppText variant="body" color="muted">
          {staffCount === null ? "clocked in" : `of ${staffCount} staff`}
        </AppText>
      </View>
      {people.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <AppText variant="lead">Nobody has clocked in at this outlet yet.</AppText>
        </View>
      ) : (
        <View style={styles.list}>
          {people.slice(0, 3).map((person, index) => (
            <View key={person.userId} style={styles.person}>
              <Avatar name={person.name} index={index} />
              <View style={styles.text}>
                <AppText variant="body" style={styles.name}>
                  {person.name}
                </AppText>
                <AppText variant="meta">{`In since ${person.since}`}</AppText>
              </View>
            </View>
          ))}
        </View>
      )}
    </OverviewCard>
  );
}

function countLabel(onShift: number, staff: number | null): string {
  const people = `${onShift} ${onShift === 1 ? "person" : "people"} on shift`;
  return staff === null ? people : `${people} of ${staff} staff`;
}

const styles = StyleSheet.create({
  count: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  number: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46 },
  empty: { padding: 16, borderRadius: radii.row, borderWidth: 1 },
  list: { gap: 12 },
  person: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 14.5 },
});
