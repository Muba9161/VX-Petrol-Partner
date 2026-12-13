import type { ReactNode } from "react";
import { Modal as NativeModal, Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing } from "@/theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";

interface ModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ visible, title, onClose, children }: ModalProps) {
  const { colors } = useTheme();
  return (
    <NativeModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      <Pressable
        accessibilityLabel="Close dialog"
        style={[styles.scrim, { backgroundColor: colors.scrim }]}
        onPress={onClose}
      />
      <View style={styles.center} pointerEvents="box-none">
        <View
          style={[
            styles.dialog,
            { backgroundColor: colors.dialog, borderColor: colors.dialogBorder },
          ]}
        >
          <AppText variant="heading">{title}</AppText>
          {children}
          <Button label="Close" onPress={onClose} variant="ghost" />
        </View>
      </View>
    </NativeModal>
  );
}

const styles = StyleSheet.create({
  scrim: StyleSheet.absoluteFill,
  center: { flex: 1, justifyContent: "center", padding: spacing.xl },
  dialog: {
    borderRadius: radii.inner,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.lg,
  },
});
