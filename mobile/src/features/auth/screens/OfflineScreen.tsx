import { StyleSheet, View } from "react-native";
import { AppText, BrandMark, ErrorState, Screen } from "@/components/ui";
import { useAuth } from "../AuthProvider";

/** The saved session could not be checked because the server was unreachable. */
export function OfflineScreen() {
  const { retryStartup } = useAuth();
  return (
    <Screen>
      <View style={styles.brand}>
        <BrandMark />
        <AppText variant="heading">Petrol Partner</AppText>
      </View>
      <ErrorState
        title="You're offline"
        message="Can't reach the server. Check your connection and try again."
        onRetry={retryStartup}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ brand: { flexDirection: "row", alignItems: "center", gap: 12 } });
