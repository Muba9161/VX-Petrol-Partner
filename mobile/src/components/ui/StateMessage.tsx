import { StyleSheet, View } from "react-native";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { Chip, type ChipTone } from "./Chip";
import { Glass } from "./Glass";

interface StateMessageProps {
  kicker: string;
  tone: ChipTone;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: "primary" | "ghost";
}

/** Shared layout for the empty, error and permission-denied states. */
export function StateMessage({
  kicker,
  tone,
  title,
  message,
  actionLabel,
  onAction,
  actionVariant = "primary",
}: StateMessageProps) {
  return (
    <Glass>
      <View style={styles.stack}>
        <Chip label={kicker} tone={tone} />
        <AppText variant="heading">{title}</AppText>
        <AppText
          variant="body"
          color="muted"
          accessibilityRole={tone === "error" ? "alert" : undefined}
        >
          {message}
        </AppText>
        {actionLabel && onAction ? (
          <Button label={actionLabel} onPress={onAction} variant={actionVariant} />
        ) : null}
      </View>
    </Glass>
  );
}

const styles = StyleSheet.create({ stack: { gap: 12 } });
