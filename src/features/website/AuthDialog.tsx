"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { TextField } from "@/components/ui/Fields";
import { EMAIL_RE, MOBILE_RE } from "@/lib/format";

export type AuthMode = "signin" | "signup";
type Errors = Partial<Record<"name" | "identity" | "email" | "mobile" | "password" | "terms", string>>;
type Phase = "form" | "busy" | "done";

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
  const [errors, setErrors] = useState<Errors>({});
  const [phase, setPhase] = useState<Phase>("form");
  const [busyLabel, setBusyLabel] = useState("");
  const [doneTitle, setDoneTitle] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [shake, setShake] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const signup = mode === "signup";

  const finish = (title: string, label: string) => {
    setBusyLabel(label);
    setPhase("busy");
    timer.current = setTimeout(() => { setDoneTitle(title); setPhase("done"); }, 1100);
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Errors = {};
    if (signup) {
      if (v("name").length < 2) errs.name = "Enter your full name.";
      if (!EMAIL_RE.test(v("email"))) errs.email = "Enter a valid email address.";
      if (!MOBILE_RE.test(v("mobile"))) errs.mobile = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
      if (v("password").length < 8) errs.password = "Use at least 8 characters.";
      if (!f.get("terms")) errs.terms = "Accept the terms to continue.";
    } else {
      const id = v("identity");
      if (!EMAIL_RE.test(id) && !MOBILE_RE.test(id)) errs.identity = "Enter your email or 10-digit mobile number.";
      if (!v("password")) errs.password = "Enter your password.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      setShake(true);
      setTimeout(() => setShake(false), 450);
      return;
    }
    finish(signup ? "Account created" : "You are signed in", signup ? "Creating account…" : "Signing in…");
  };

  const busy = phase === "busy";
  const switchMode = (m: AuthMode) => { setMode(m); setErrors({}); };

  const header = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <div role="tablist" aria-label="Account" className="pills" style={{ position: "relative", padding: 4 }}>
        {(["signin", "signup"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} className="pill" aria-pressed={mode === m} onClick={() => switchMode(m)} disabled={busy}>
            {m === "signin" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <button type="button" className="iconbtn" aria-label="Close" onClick={onClose}><Icon name="close" size={18} /></button>
    </div>
  );

  return (
    <Modal titleId="auth-title" onClose={onClose} header={header}>
      {phase === "done" ? (
        <div className="stack g16" style={{ alignItems: "center", textAlign: "center", padding: "12px 0 4px" }}>
          <span style={{ display: "grid", placeItems: "center", width: 64, height: 64, borderRadius: "50%", background: "var(--t-bg)", color: "var(--ok)", border: "1px solid var(--t-b)" }}>
            <svg className="ic" width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path className="draw" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <h2 id="auth-title" style={{ margin: 0, fontSize: 26, lineHeight: 1.15, letterSpacing: "-.02em", fontWeight: 600 }}>{doneTitle}</h2>
          <p className="lead lead-sm" style={{ maxWidth: 340 }}>
            {signup ? "Next, add your business entity and first outlet. Your document checklist is ready when you are." : "Your outlets, team and Saarthi listing are waiting."}
          </p>
          <Link href="/portal" className="btn btn-primary" style={{ width: "100%" }}>Continue to owner portal</Link>
        </div>
      ) : (
        <>
          <div className="wrap" style={{ alignItems: "center", gap: 14 }}>
            <BrandMark size={46} />
            <div className="stack" style={{ gap: 4 }}>
              <h2 id="auth-title" style={{ margin: 0, fontSize: 22, lineHeight: 1.2, letterSpacing: "-.02em", fontWeight: 600 }}>
                {signup ? "Create your owner account" : "Welcome back"}
              </h2>
              <p className="lead" style={{ fontSize: 14 }}>
                {signup ? "Founding offer: 50% off your first outlet for 12 months." : "Sign in to manage your outlets, team and Saarthi listing."}
              </p>
            </div>
          </div>
          <button type="button" className="gbtn" disabled={busy} onClick={() => finish("Signed in with Google", "Connecting to Google…")}>
            <GoogleG />
            {busy && busyLabel.startsWith("Connecting") ? "Connecting to Google…" : signup ? "Sign up with Google" : "Sign in with Google"}
          </button>
          <div className="wrap" style={{ alignItems: "center", gap: 12, color: "var(--subtle)", fontSize: 13 }}>
            <span style={{ flex: 1, height: 1, background: "var(--line)" }} />or use your email<span style={{ flex: 1, height: 1, background: "var(--line)" }} />
          </div>
          <form onSubmit={submit} noValidate className={`stack g14${shake ? " shake" : ""}`}>
            {signup ? (
              <>
                <TextField label="Full name" name="name" placeholder="As on your PAN card" autoComplete="name" error={errors.name} />
                <TextField label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" error={errors.email} />
                <div className="field">
                  <label className="label" htmlFor="auth-mobile">Mobile number</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <span className="prefix" aria-hidden="true">+91</span>
                    <input id="auth-mobile" name="mobile" type="tel" inputMode="numeric" maxLength={10} className="input" placeholder="10-digit mobile number" aria-invalid={!!errors.mobile} />
                  </div>
                  {errors.mobile ? <span className="errtext" role="alert">{errors.mobile}</span> : null}
                </div>
              </>
            ) : (
              <TextField label="Email or mobile number" name="identity" autoComplete="username" placeholder="you@example.com or 10-digit mobile" error={errors.identity} />
            )}
            <div className="field">
              <label className="label" htmlFor="auth-pw">
                <span>Password</span>
                {!signup ? <button type="button" className="textbtn" style={{ minHeight: 24, fontSize: 12.5 }} onClick={() => setErrors({ password: "Password reset is not available in this prototype." })}>Forgot password?</button> : null}
              </label>
              <div style={{ position: "relative" }}>
                <input id="auth-pw" name="password" type={showPw ? "text" : "password"} className="input" style={{ paddingRight: 54 }} placeholder={signup ? "At least 8 characters" : "Your password"} autoComplete={signup ? "new-password" : "current-password"} aria-invalid={!!errors.password} />
                <button type="button" className="iconbtn" style={{ position: "absolute", right: 0, top: 1, width: 44, height: 44, border: 0, background: "transparent" }} aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw((s) => !s)}>
                  <Icon name={showPw ? "eyeOff" : "eye"} size={18} />
                </button>
              </div>
              {errors.password ? <span className="errtext" role="alert">{errors.password}</span> : null}
            </div>
            {signup ? (
              <div className="stack g8">
                <label className="check"><input type="checkbox" name="terms" /><span>I agree to the Terms and Privacy policy.</span></label>
                {errors.terms ? <span className="errtext" role="alert">{errors.terms}</span> : null}
              </div>
            ) : null}
            <Button variant="primary" type="submit" busy={busy} style={{ width: "100%" }}>
              {busy ? busyLabel : signup ? "Create account" : "Sign in"}
            </Button>
          </form>
          <p className="meta" style={{ margin: 0, textAlign: "center", fontSize: 13.5 }}>
            {signup ? "Already have an account? " : "New to Petrol Partner? "}
            <button type="button" className="textbtn" style={{ minHeight: 32 }} onClick={() => switchMode(signup ? "signin" : "signup")} disabled={busy}>
              {signup ? "Sign in" : "Create an account"}
            </button>
          </p>
        </>
      )}
    </Modal>
  );
}
