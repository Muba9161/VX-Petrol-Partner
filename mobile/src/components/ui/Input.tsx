import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radii } from "@/theme/tokens";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

interface InputProps
  extends Pick<
    TextInputProps,
    | "value"
    | "onChangeText"
    | "placeholder"
    | "keyboardType"
    | "autoCapitalize"
    | "autoComplete"
    | "textContentType"
    | "maxLength"
    | "returnKeyType"
    | "onSubmitEditing"
  > {
  label: string;
  error?: string;
  /** Fixed text before the value, for example "+91". */
  prefix?: string;
  /** Hides the text and adds a show/hide button. */
  secret?: boolean;
  /** A taller box for a few lines of text. */
  multiline?: boolean;
  /** A small text button beside the label, such as "Forgot password?". */
  labelAction?: { label: string; onPress: () => void };
}

export function Input({
  label,
  error,
  prefix,
  secret = false,
  multiline = false,
  labelAction,
  ...inputProps
}: InputProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const borderColor = error ? colors.bad : focused ? colors.link : colors.fieldBorder;
  const ring = error ? colors.errorRing : focused ? colors.focusRing : undefined;

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <AppText variant="meta" color="muted" style={styles.label}>
          {label}
        </AppText>
        {labelAction ? (
          <Pressable accessibilityRole="button" onPress={labelAction.onPress} style={styles.labelAction}>
            <AppText variant="meta" color="link" style={styles.label}>
              {labelAction.label}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.line}>
        {prefix ? (
          <View style={[styles.prefix, { backgroundColor: colors.field, borderColor: colors.fieldBorder }]}>
            <AppText variant="body" color="muted" style={styles.prefixText}>
              {prefix}
            </AppText>
          </View>
        ) : null}
        <View
          style={[
            styles.box,
            multiline && styles.boxMultiline,
            { backgroundColor: colors.field, borderColor, boxShadow: ring && `0 0 0 4px ${ring}` },
          ]}
        >
          <TextInput
            {...inputProps}
            accessibilityLabel={label}
            multiline={multiline}
            textAlignVertical={multiline ? "top" : "center"}
            secureTextEntry={secret && !revealed}
            placeholderTextColor={colors.subtle}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[styles.input, multiline && styles.inputMultiline, { color: colors.text }]}
          />
          {secret ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={revealed ? "Hide password" : "Show password"}
              onPress={() => setRevealed((value) => !value)}
              style={styles.reveal}
            >
              <Icon name={revealed ? "eyeOff" : "eye"} size={18} color={colors.text} />
            </Pressable>
          ) : null}
        </View>
      </View>
      {error ? (
        <View style={styles.error}>
          <Icon name="alert" size={14} color={colors.error.text} />
          <AppText variant="meta" accessibilityRole="alert" style={{ color: colors.error.text }}>
            {error}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 7 },
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
  labelAction: { minHeight: 32, justifyContent: "center" },
  line: { flexDirection: "row", gap: 8 },
  prefix: {
    height: 50,
    paddingHorizontal: 14,
    borderRadius: radii.field,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  prefixText: { fontFamily: fonts.bodySemiBold },
  box: {
    flex: 1,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.field,
    borderWidth: 1,
    paddingLeft: 14,
  },
  boxMultiline: { height: 96, alignItems: "flex-start" },
  input: { flex: 1, height: 50, fontFamily: fonts.bodyMedium, fontSize: 15 },
  inputMultiline: { height: "100%", paddingTop: 13, paddingRight: 14 },
  reveal: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: 2 },
  error: { flexDirection: "row", alignItems: "center", gap: 6 },
});
