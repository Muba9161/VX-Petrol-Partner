import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Banner, Button, Input } from "@/components/ui";
import { describeFailure } from "../form-errors";
import { fieldErrorsFrom, signInSchema } from "../schemas";
import { useAuth } from "../AuthProvider";

export function SignInForm({ onForgotPassword }: { onForgotPassword: () => void }) {
  const { signIn } = useAuth();
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const parsed = signInSchema.safeParse({ identity, password });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setBusy(true);
    try {
      await signIn(parsed.data);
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
        label="Email or mobile number"
        placeholder="you@example.com or 10-digit mobile"
        value={identity}
        onChangeText={setIdentity}
        error={errors.identity}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
      />
      <Input
        label="Password"
        placeholder="Your password"
        labelAction={{ label: "Forgot password?", onPress: onForgotPassword }}
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secret
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {formError ? <Banner tone="error" message={formError} /> : null}
      <Button label="Sign in" onPress={submit} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: 14 } });
