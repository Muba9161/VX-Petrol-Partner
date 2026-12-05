"use client";

import { useId, useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button, ButtonLink } from "@/components/ui/Button";
import { MobileField, PasswordField, TextField } from "@/components/ui/Fields";
import { useSafeTimeout } from "@/hooks/useSafeTimeout";
import { hasErrors, readForm } from "@/lib/validation";
import { validateSignin, validateSignup, type AuthErrors } from "./auth.validation";

export type AuthMode = "signin" | "signup";
type Phase = "form" | "busy" | "done";

const MODES: { id: AuthMode; label: string }[] = [{ id: "signin", label: "Sign in" }, { id: "signup", label: "Create account" }];
const GOOGLE_BUSY = "Connecting to Google…";
const BUSY_MS = 1100;
const SHAKE_MS = 450;

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

/** Sign in / Create account dialog (design system 12.1). Front-end only: no real authentication. */
export function AuthDialog({ initialMode, onClose }: { initialMode: AuthMode; onClose: () => void }) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [phase, setPhase] = useState<Phase>("form");
  const [busyLabel, setBusyLabel] = useState("");
  const [doneTitle, setDoneTitle] = useState("");
  const [shake, setShake] = useState(false);
  const schedule = useSafeTimeout();
  const termsErrId = useId();
  const signup = mode === "signup";
  const busy = phase === "busy";

  const finish = (title: string, label: string) => {
    setBusyLabel(label);
    setPhase("busy");
    schedule(() => { setDoneTitle(title); setPhase("done"); }, BUSY_MS);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = readForm(e.currentTarget);
    const errs = signup ? validateSignup(value) : validateSignin(value);
    setErrors(errs);
    if (hasErrors(errs)) {
      setShake(true);
      schedule(() => setShake(false), SHAKE_MS);
      return;
    }
    finish(signup ? "Account created" : "You are signed in", signup ? "Creating account…" : "Signing in…");
  };

  const switchMode = (m: AuthMode) => { setMode(m); setErrors({}); };

  const tabs = (
    <div className="authtabs" role="group" aria-label="Sign in or create an account" data-mode={mode}>
      <span className="authind" aria-hidden="true" />
      {MODES.map((m) => (
        <button key={m.id} type="button" className="authtab" aria-pressed={mode === m.id} onClick={() => switchMode(m.id)} disabled={busy}>
          {m.label}
        </button>
      ))}
    </div>
  );

  return (
    <Modal header={tabs} onClose={onClose}>
      {({ titleId }) => phase === "done" ? (
        <div className="flex flex-col items-center gap-3.5 pt-2 pb-1 text-center">
          <span className="status-ic size-[68px] border border-[var(--t-b)] bg-t-bg text-ok">
            <svg className="ic" width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path className="draw" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <h2 id={titleId} className="title-done">{doneTitle}</h2>
          <p className="lead lead-sm max-w-[340px]">
            {signup ? "Next, add your business entity and first outlet. Your document checklist is ready when you are." : "Your outlets, team and Saarthi listing are waiting."}
          </p>
          <ButtonLink href="/portal" variant="primary" className="w-full">Continue to owner portal</ButtonLink>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3.5">
            <BrandMark large />
            <div className="flex flex-col gap-1">
              <h2 id={titleId} className="title-dialog">{signup ? "Create your owner account" : "Welcome back"}</h2>
              <p className="lead text-ui">
                {signup ? "Founding offer: 50% off your first outlet for 12 months." : "Sign in to manage your outlets, team and Saarthi listing."}
              </p>
            </div>
          </div>
          <button type="button" className="gbtn" disabled={busy} onClick={() => finish("Signed in with Google", GOOGLE_BUSY)}>
            <GoogleG />
            {busy && busyLabel === GOOGLE_BUSY ? GOOGLE_BUSY : signup ? "Sign up with Google" : "Sign in with Google"}
          </button>
          <div className="or-rule">or use your email</div>
          <form onSubmit={submit} noValidate className={`flex flex-col gap-3.5${shake ? " shake" : ""}`}>
            {signup ? (
              <>
                <TextField label="Full name" name="name" placeholder="As on your PAN card" autoComplete="name" error={errors.name} />
                <TextField label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" error={errors.email} />
                <MobileField name="mobile" error={errors.mobile} />
              </>
            ) : (
              <TextField label="Email or mobile number" name="identity" autoComplete="username" placeholder="you@example.com or 10-digit mobile" error={errors.identity} />
            )}
            <PasswordField
              name="password"
              placeholder={signup ? "At least 8 characters" : "Your password"}
              autoComplete={signup ? "new-password" : "current-password"}
              error={errors.password}
              right={signup ? undefined : (
                <button type="button" className="textbtn min-h-6 text-meta" onClick={() => setErrors({ password: "Password reset is not available in this prototype." })}>
                  Forgot password?
                </button>
              )}
            />
            {signup ? (
              <div className="flex flex-col gap-2">
                <label className="check">
                  <input type="checkbox" name="terms" aria-invalid={!!errors.terms} aria-describedby={errors.terms ? termsErrId : undefined} />
                  <span>I agree to the Terms and Privacy policy.</span>
                </label>
                {errors.terms ? <span className="errtext" role="alert" id={termsErrId}>{errors.terms}</span> : null}
              </div>
            ) : null}
            <Button variant="primary" type="submit" busy={busy} className="w-full">
              {busy ? busyLabel : signup ? "Create account" : "Sign in"}
            </Button>
          </form>
          <p className="meta text-center text-small">
            {signup ? "Already have an account? " : "New to Petrol Partner? "}
            <button type="button" className="textbtn min-h-8" onClick={() => switchMode(signup ? "signin" : "signup")} disabled={busy}>
              {signup ? "Sign in" : "Create an account"}
            </button>
          </p>
        </>
      )}
    </Modal>
  );
}
