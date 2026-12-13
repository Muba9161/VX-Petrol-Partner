import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Banner, Button, Input } from "@/components/ui";
import type { CodePurpose } from "../api";
import { useAuth } from "../AuthProvider";
import { describeFailure } from "../form-errors";
import {
  codeRequestFormSchema,
  codeSignInSchema,
  fieldErrorsFrom,
  passwordResetFormSchema,
} from "../schemas";

interface EmailCodeFormProps {
  purpose: CodePurpose;
  /** Called with the server's message after a new password has been set. */
  onPasswordReset?: (message: string) => void;
}

/**
 * The web app's email-code flow: send a 6-digit code to an email, then enter it to sign in or to
 * set a new password. The "code sent" message is the same whether or not the email has an account.
 */
export function EmailCodeForm({ purpose, onPasswordReset }: EmailCodeFormProps) {
  const { requestCode, signInWithCode, resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const resetting = purpose === "password_reset";

  async function run(action: () => Promise<void>) {
    setFormError(null);
    setBusy(true);
    try {
      await action();
    } catch (error) {
      const failure = describeFailure(error);
      setErrors(failure.fields);
      setFormError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  function sendCode() {
    const parsed = codeRequestFormSchema.safeParse({ email });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setErrors({});
    return run(async () => {
      setNote(await requestCode(parsed.data.email, purpose));
      setSentTo(parsed.data.email);
      setCode("");
    });
  }

  function verify() {
    if (resetting) {
      const parsed = passwordResetFormSchema.safeParse({ email: sentTo ?? email, code, newPassword });
      if (!parsed.success) {
        setErrors(fieldErrorsFrom(parsed.error));
        return;
      }
      setErrors({});
      return run(async () => onPasswordReset?.(await resetPassword(parsed.data)));
    }
    const parsed = codeSignInSchema.safeParse({ email: sentTo ?? email, code });
    if (!parsed.success) {
      setErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setErrors({});
    return run(() => signInWithCode(parsed.data));
  }

  function changeEmail(next: string) {
    setEmail(next);
    if (sentTo !== null && next.trim().toLowerCase() !== sentTo) {
      setSentTo(null);
      setNote(null);
    }
  }

  return (
    <View style={styles.form}>
      <Input
        label="Email address"
        placeholder="you@example.com"
        value={email}
        onChangeText={changeEmail}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      {note ? <Banner tone="neutral" message={note} /> : null}
      {sentTo ? (
        <>
          <Input
            label="6-digit verification code"
            placeholder="Enter 6-digit code"
            value={code}
            onChangeText={setCode}
            error={errors.code}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            labelAction={{ label: "Resend code", onPress: () => void sendCode() }}
          />
          {resetting ? (
            <Input
              label="New password"
              placeholder="At least 8 characters"
              value={newPassword}
              onChangeText={setNewPassword}
              error={errors.newPassword}
              secret
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
            />
          ) : null}
        </>
      ) : null}
      {formError ? <Banner tone="error" message={formError} /> : null}
      {sentTo ? (
        <Button
          label={resetting ? "Verify and update password" : "Verify and sign in"}
          onPress={() => void verify()}
          loading={busy}
        />
      ) : (
        <Button label="Send verification code" icon="mail" onPress={() => void sendCode()} loading={busy} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: 14 } });
