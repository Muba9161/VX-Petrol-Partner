import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { AppText, Banner, Button, Checkbox, Input } from "@/components/ui";
import { getApiBaseUrl } from "@/lib/api/config";
import { useTheme } from "@/theme/ThemeProvider";
import { describeFailure } from "../form-errors";
import { fieldErrorsFrom, registerSchema } from "../schemas";
import { useAuth } from "../AuthProvider";

function openPage(path: "/terms" | "/privacy") {
  return Linking.openURL(`${getApiBaseUrl()}${path}`);
}

export function RegisterForm() {
  const { register } = useAuth();
  const { colors } = useTheme();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const parsed = registerSchema.safeParse({
      name,
      email,
      mobile,
      password,
      organizationName,
      termsAccepted,
    });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setBusy(true);
    try {
      await register(parsed.data);
    } catch (error) {
      const failure = describeFailure(error);
      setErrors(failure.fields);
      setFormError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.form}>
      <Input
        label="Full name"
        placeholder="As on your PAN card"
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
      />
      <Input
        label="Email"
        placeholder="you@example.com"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <Input
        label="Mobile number"
        placeholder="10-digit mobile number"
        prefix="+91"
        value={mobile}
        onChangeText={setMobile}
        error={errors.mobile}
        keyboardType="number-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={14}
      />
      <Input
        label="Password"
        placeholder="At least 8 characters"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secret
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Input
        label="Business name (optional)"
        value={organizationName}
        onChangeText={setOrganizationName}
        error={errors.organizationName}
        returnKeyType="done"
      />

      <Checkbox checked={termsAccepted} onChange={setTermsAccepted} label="I agree to the Terms and Privacy policy">
        <AppText variant="lead">
          I agree to the{" "}
          <AppText variant="lead" color="link" accessibilityRole="link" onPress={() => openPage("/terms")}>
            Terms
          </AppText>{" "}
          and{" "}
          <AppText variant="lead" color="link" accessibilityRole="link" onPress={() => openPage("/privacy")}>
            Privacy policy
          </AppText>
          .
        </AppText>
      </Checkbox>
      {errors.termsAccepted ? (
        <AppText variant="meta" accessibilityRole="alert" style={{ color: colors.error.text }}>
          {errors.termsAccepted}
        </AppText>
      ) : null}

      {formError ? <Banner tone="error" message={formError} /> : null}
      <Button label="Create account" onPress={submit} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14 },
});
