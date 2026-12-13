import { StyleSheet, View } from "react-native";
import { AppText, BrandMark, Screen, Skeleton } from "@/components/ui";

/** Shown for a moment while the app checks for a saved session. */
export function BootScreen() {
  return (
    <Screen>
      <View style={styles.brand}>
        <BrandMark />
        <AppText variant="heading">Petrol Partner</AppText>
      </View>
      <Skeleton height={120} />
    </Screen>
  );
}

const styles = StyleSheet.create({ brand: { flexDirection: "row", alignItems: "center", gap: 12 } });
