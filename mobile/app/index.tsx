import { AppText, EmptyState, Screen } from "@/components/ui";

export default function HomeScreen() {
  return (
    <Screen>
      <AppText variant="kicker">VorldX</AppText>
      <AppText variant="title">Petrol Partner</AppText>
      <EmptyState
        title="Sign in is coming next"
        message="The mobile app is being built. Sign in and your role's screens arrive in the next releases."
      />
    </Screen>
  );
}
