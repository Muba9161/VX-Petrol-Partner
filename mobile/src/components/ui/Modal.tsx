import { BlurView } from "expo-blur";
import { useEffect, useState, type ReactNode } from "react";
import {
  Animated,
  Easing,
  Modal as NativeModal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/theme/ThemeProvider";
import { motion, radii } from "@/theme/tokens";
import { useReducedMotion } from "@/theme/useReducedMotion";
import { AppText } from "./AppText";
import { IconButton } from "./IconButton";

interface ModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

const ENTER_EASING = Easing.bezier(0.16, 1, 0.3, 1);

/** Dialog shown as a bottom sheet: blurred backdrop, grab handle, slides up and down. */
export function Modal({ visible, title, onClose, children }: ModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [progress] = useState(() => new Animated.Value(visible ? 1 : 0));

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (reduced) {
      progress.setValue(visible ? 1 : 0);
      return;
    }
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? motion.dialogIn : motion.dialogOut,
      easing: visible ? ENTER_EASING : Easing.ease,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, reduced, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <NativeModal
      visible={visible || (mounted && !reduced)}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close dialog"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          onPress={onClose}
        >
          <BlurView intensity={20} tint={colors.scheme} style={StyleSheet.absoluteFill} />
        </Pressable>
      </Animated.View>
      <View style={styles.bottom} pointerEvents="box-none">
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.dialog,
              borderColor: colors.dialogBorder,
              boxShadow: colors.dialogShadow,
              maxHeight: height * 0.9,
              transform: [{ translateY }],
            },
          ]}
        >
          <View style={[styles.grab, { backgroundColor: colors.line }]} />
          <View style={styles.header}>
            <AppText variant="heading" style={styles.title} accessibilityRole="header">
              {title}
            </AppText>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView
            contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 28 }]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </NativeModal>
  );
}

const styles = StyleSheet.create({
  bottom: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  grab: { width: 40, height: 5, borderRadius: 5, alignSelf: "center", marginTop: 10 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  title: { flex: 1 },
  body: { paddingHorizontal: 20, paddingTop: 4, gap: 16 },
});
