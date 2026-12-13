import { StyleSheet, View } from "react-native";
import { AppText, Glass, Screen, ThemeToggle } from "@/components/ui";
import { greeting } from "@/lib/format";
import { AccountPanel } from "../components/AccountPanel";

/** Home for roles without floor screens yet (for example the accountant). */
export function AccountScreen() {
  return (
    <Screen>
      <View style={styles.top}>
        <AppText variant="kicker">{greeting(new Date().getHours())}</AppText>
        <ThemeToggle />
      </View>
      <Glass>
        <AccountPanel />
      </Glass>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});
