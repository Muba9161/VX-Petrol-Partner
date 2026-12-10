"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { TextField } from "@/components/ui/Fields";
import { ApiClientError } from "@/lib/api/client";
import { loginApi, registerApi, requestOtpApi, verifyOtpApi } from "@/lib/api/auth.api";
import { EMAIL_RE, MOBILE_RE } from "@/lib/format";

export type AuthMode = "signin" | "signup";
type SigninMethod = "password" | "otp" | "reset";
type ErrorKey =
  | "name"
  | "identity"
  | "email"
  | "mobile"
  | "password"
  | "code"
  | "newPassword"
  | "terms"
  | "_form";
type Errors = Partial<Record<ErrorKey, string>>;
type Phase = "form" | "busy" | "done";

function safeRedirectPath(nextPath: string | null | undefined, fallback = "/portal"): string {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) return fallback;
  return nextPath;
}

/** Sign in / Create account dialog (Midnight Glass 12.1) wired to /api/v1/auth/*. */
export function AuthDialog({
  initialMode,
  nextPath,
  onClose,
}: {
  initialMode: AuthMode;
  nextPath?: string | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [signinMethod, setSigninMethod] = useState<SigninMethod>("password");
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpEmail, setOtpEmail] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("form");
  const [busyLabel, setBusyLabel] = useState("");
  const [doneTitle, setDoneTitle] = useState("");
  const [doneSub, setDoneSub] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [shake, setShake] = useState(false);
  const [targetHref, setTargetHref] = useState(() => safeRedirectPath(nextPath));

  const signup = mode === "signup";
  const busy = phase === "busy";

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 450);
  };

  const mapApiError = (err: unknown) => {
    if (err instanceof ApiClientError) {
      const next: Errors = {};
      if (err.fieldErrors) {
        for (const [k, msg] of Object.entries(err.fieldErrors)) {
          next[k as ErrorKey] = msg;
        }
      }
      if (!Object.keys(next).length) next._form = err.message;
      setErrors(next);
    } else {
      setErrors({ _form: "Unable to connect right now. Please try again." });
    }
    setPhase("form");
    triggerShake();
  };

  const switchMode = (m: AuthMode) => {
    setMode(m);
    setSigninMethod("password");
    setOtpSentTo(null);
    setStatusNote(null);
    setErrors({});
  };

  const switchSigninMethod = (method: SigninMethod) => {
    setSigninMethod(method);
    setOtpSentTo(null);
    setStatusNote(null);
    setErrors({});
  };

  const handleRequestOtp = async () => {
    const email = otpEmail.trim().toLowerCase();
    const errs: Errors = {};
    if (!EMAIL_RE.test(email)) {
      errs.email = "Enter a valid email address for verification code.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) {
      triggerShake();
      return;
    }

    setBusyLabel("Sending code…");
    setPhase("busy");
    try {
      const purpose = signinMethod === "reset" ? "password_reset" : "login";
      const res = await requestOtpApi({ email, purpose });
      setOtpSentTo(email);
      setStatusNote(res.message);
      setPhase("form");
    } catch (err) {
      mapApiError(err);
    }
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Errors = {};
    setStatusNote(null);

    if (signup) {
      if (v("name").length < 2) errs.name = "Enter your full name.";
      if (!EMAIL_RE.test(v("email"))) errs.email = "Enter a valid email address.";
      if (!MOBILE_RE.test(v("mobile"))) {
        errs.mobile = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
      }
      if (v("password").length < 8) errs.password = "Use at least 8 characters.";
      if (!f.get("terms")) errs.terms = "Accept the terms to continue.";
    } else if (signinMethod === "password") {
      const id = v("identity");
      if (!EMAIL_RE.test(id) && !MOBILE_RE.test(id.replace(/[\s-]/g, ""))) {
        errs.identity = "Enter your email or 10-digit mobile number.";
      }
      if (!v("password")) errs.password = "Enter your password.";
    } else {
      const email = otpEmail.trim().toLowerCase();
      if (!EMAIL_RE.test(email)) {
        errs.email = "Enter a valid email address for verification code.";
      }
      if (!otpSentTo) {
        await handleRequestOtp();
        return;
      }
      if (!/^\d{6}$/.test(v("code"))) errs.code = "Enter the 6-digit verification code.";
      if (signinMethod === "reset" && v("newPassword").length < 8) {
        errs.newPassword = "Use at least 8 characters.";
      }
    }

    setErrors(errs);
    if (Object.keys(errs).length) {
      triggerShake();
      return;
    }

    try {
      if (signup) {
        setBusyLabel("Creating account…");
        setPhase("busy");
        await registerApi({
          name: v("name"),
          email: v("email"),
          mobile: v("mobile"),
          password: v("password"),
          termsAccepted: true,
        });
        setDoneTitle("Account created");
        setDoneSub("Next, add your business entity and first outlet. Your document checklist is ready when you are.");
        setTargetHref(safeRedirectPath(nextPath, "/portal"));
        setPhase("done");
        router.refresh();
        return;
      }

      if (signinMethod === "password") {
        setBusyLabel("Signing in…");
        setPhase("busy");
        const session = await loginApi({ identity: v("identity"), password: v("password") });
        const fallback =
          session.user.systemRole === "VORLDX_ADMIN" || session.user.systemRole === "COMPLIANCE_REVIEWER"
            ? "/admin"
            : session.memberships.length > 0 && session.memberships.every((m) => m.role === "Fuel attendant")
              ? "/attendant"
              : "/portal";
        setTargetHref(safeRedirectPath(nextPath, fallback));
        setDoneTitle("You are signed in");
        setDoneSub("Your outlets, team and Saarthi listing are waiting.");
        setPhase("done");
        router.refresh();
        return;
      }

      if (signinMethod === "otp") {
        setBusyLabel("Verifying code…");
        setPhase("busy");
        const outcome = await verifyOtpApi({
          email: otpEmail.trim().toLowerCase(),
          purpose: "login",
          code: v("code"),
        });
        if ("user" in outcome) {
          const fallback =
            outcome.user.systemRole === "VORLDX_ADMIN" || outcome.user.systemRole === "COMPLIANCE_REVIEWER"
              ? "/admin"
              : "/portal";
          setTargetHref(safeRedirectPath(nextPath, fallback));
        }
        setDoneTitle("You are signed in");
        setDoneSub("Your outlets, team and Saarthi listing are waiting.");
        setPhase("done");
        router.refresh();
        return;
      }

      setBusyLabel("Updating password…");
      setPhase("busy");
      await verifyOtpApi({
        email: otpEmail.trim().toLowerCase(),
        purpose: "password_reset",
        code: v("code"),
        newPassword: v("newPassword"),
      });
      setSigninMethod("password");
      setOtpSentTo(null);
      setStatusNote("Password updated. Sign in with your new password.");
      setPhase("form");
    } catch (err) {
      mapApiError(err);
    }
  };

  const header = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <div role="group" aria-label="Account" className="pills" style={{ position: "relative", padding: 4 }}>
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            className="pill"
            aria-pressed={mode === m}
            onClick={() => switchMode(m)}
            disabled={busy}
          >
            {m === "signin" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <button type="button" className="iconbtn" aria-label="Close" onClick={onClose}>
        <Icon name="close" size={18} />
      </button>
    </div>
  );

  return (
    <Modal titleId="auth-title" onClose={onClose} header={header}>
      {phase === "done" ? (
        <div className="stack g16" style={{ alignItems: "center", textAlign: "center", padding: "12px 0 4px" }}>
          <span
            style={{
              display: "grid",
              placeItems: "center",
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "var(--t-bg)",
              color: "var(--ok)",
              border: "1px solid var(--t-b)",
            }}
          >
            <svg className="ic" width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
              <path className="draw" d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <h2 id="auth-title" style={{ margin: 0, fontSize: 26, lineHeight: 1.15, letterSpacing: "-.02em", fontWeight: 600 }}>
            {doneTitle}
          </h2>
          <p className="lead lead-sm" style={{ maxWidth: 340 }}>
            {doneSub}
          </p>
          <Link href={targetHref} className="btn btn-primary" style={{ width: "100%" }} onClick={onClose}>
            {targetHref.startsWith("/admin")
              ? "Continue to VorldX admin"
              : targetHref.startsWith("/attendant")
                ? "Continue to attendant app"
                : "Continue to owner portal"}
          </Link>
        </div>
      ) : (
        <>
          <div className="wrap" style={{ alignItems: "center", gap: 14 }}>
            <BrandMark size={46} />
            <div className="stack" style={{ gap: 4 }}>
              <h2 id="auth-title" style={{ margin: 0, fontSize: 22, lineHeight: 1.2, letterSpacing: "-.02em", fontWeight: 600 }}>
                {signup
                  ? "Create your owner account"
                  : signinMethod === "reset"
                    ? "Reset your password"
                    : "Welcome back"}
              </h2>
              <p className="lead" style={{ fontSize: 14 }}>
                {signup
                  ? "Founding offer: 50% off your first outlet for 12 months."
                  : signinMethod === "reset"
                    ? "Request a 6-digit code sent to your email to set a new password."
                    : signinMethod === "otp"
                      ? "Sign in with a 6-digit code sent to your email."
                      : "Sign in to manage your outlets, team and Saarthi listing."}
              </p>
            </div>
          </div>

          {!signup ? (
            <div className="pills" role="group" aria-label="Sign-in method" style={{ alignSelf: "flex-start" }}>
              <button
                type="button"
                className="pill"
                aria-pressed={signinMethod === "password"}
                onClick={() => switchSigninMethod("password")}
                disabled={busy}
              >
                Password
              </button>
              <button
                type="button"
                className="pill"
                aria-pressed={signinMethod === "otp"}
                onClick={() => switchSigninMethod("otp")}
                disabled={busy}
              >
                One-time code
              </button>
            </div>
          ) : null}

          {errors._form ? (
            <div className="banner banner-r" role="alert">
              <Icon name="alert" size={18} />
              <span>{errors._form}</span>
            </div>
          ) : null}

          {statusNote ? (
            <div className="banner banner-t" role="status">
              <Icon name="info" size={18} />
              <span>{statusNote}</span>
            </div>
          ) : null}

          <form onSubmit={submit} noValidate className={`stack g14${shake ? " shake" : ""}`}>
            {signup ? (
              <>
                <TextField key="signup-name" label="Full name" name="name" placeholder="As on your PAN card" autoComplete="name" error={errors.name} />
                <TextField key="signup-email" label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" error={errors.email} />
                <div className="field">
                  <label className="label" htmlFor="auth-mobile">Mobile number</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <span className="prefix" aria-hidden="true">+91</span>
                    <input
                      id="auth-mobile"
                      name="mobile"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      className="input"
                      placeholder="10-digit mobile number"
                      aria-invalid={!!errors.mobile}
                    />
                  </div>
                  {errors.mobile ? <span className="errtext" role="alert">{errors.mobile}</span> : null}
                </div>
                <div className="field">
                  <label className="label" htmlFor="auth-pw">
                    <span>Password</span>
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      id="auth-pw"
                      name="password"
                      type={showPw ? "text" : "password"}
                      className="input"
                      style={{ paddingRight: 54 }}
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      aria-invalid={!!errors.password}
                    />
                    <button
                      type="button"
                      className="iconbtn"
                      style={{ position: "absolute", right: 0, top: 1, width: 44, height: 44, border: 0, background: "transparent" }}
                      aria-label={showPw ? "Hide password" : "Show password"}
                      onClick={() => setShowPw((s) => !s)}
                    >
                      <Icon name={showPw ? "eyeOff" : "eye"} size={18} />
                    </button>
                  </div>
                  {errors.password ? <span className="errtext" role="alert">{errors.password}</span> : null}
                </div>
                <div className="stack g8">
                  <label className="check">
                    <input type="checkbox" name="terms" />
                    <span>I agree to the Terms and Privacy policy.</span>
                  </label>
                  {errors.terms ? <span className="errtext" role="alert">{errors.terms}</span> : null}
                </div>
              </>
            ) : signinMethod === "password" ? (
              <>
                <TextField
                  key="signin-identity"
                  label="Email or mobile number"
                  name="identity"
                  autoComplete="username"
                  placeholder="you@example.com or 10-digit mobile"
                  error={errors.identity}
                />
                <div className="field">
                  <label className="label" htmlFor="auth-pw">
                    <span>Password</span>
                    <button
                      type="button"
                      className="textbtn"
                      style={{ minHeight: 24, fontSize: 12.5 }}
                      onClick={() => switchSigninMethod("reset")}
                    >
                      Forgot password?
                    </button>
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      id="auth-pw"
                      name="password"
                      type={showPw ? "text" : "password"}
                      className="input"
                      style={{ paddingRight: 54 }}
                      placeholder="Your password"
                      autoComplete="current-password"
                      aria-invalid={!!errors.password}
                    />
                    <button
                      type="button"
                      className="iconbtn"
                      style={{ position: "absolute", right: 0, top: 1, width: 44, height: 44, border: 0, background: "transparent" }}
                      aria-label={showPw ? "Hide password" : "Show password"}
                      onClick={() => setShowPw((s) => !s)}
                    >
                      <Icon name={showPw ? "eyeOff" : "eye"} size={18} />
                    </button>
                  </div>
                  {errors.password ? <span className="errtext" role="alert">{errors.password}</span> : null}
                </div>
              </>
            ) : (
              <>
                <TextField
                  key="otp-email"
                  label="Email address"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={otpEmail}
                  onChange={(ev) => setOtpEmail(ev.target.value)}
                  error={errors.email}
                />
                {otpSentTo ? (
                  <>
                    <TextField
                      key="otp-code"
                      label="6-digit verification code"
                      name="code"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Enter 6-digit code"
                      right={
                        <button
                          type="button"
                          className="textbtn"
                          style={{ minHeight: 24, fontSize: 12.5 }}
                          onClick={handleRequestOtp}
                          disabled={busy}
                        >
                          Resend code
                        </button>
                      }
                      error={errors.code}
                    />
                    {signinMethod === "reset" ? (
                      <div className="field">
                        <label className="label" htmlFor="reset-pw">New password</label>
                        <div style={{ position: "relative" }}>
                          <input
                            id="reset-pw"
                            name="newPassword"
                            type={showPw ? "text" : "password"}
                            className="input"
                            style={{ paddingRight: 54 }}
                            placeholder="At least 8 characters"
                            autoComplete="new-password"
                            aria-invalid={!!errors.newPassword}
                          />
                          <button
                            type="button"
                            className="iconbtn"
                            style={{ position: "absolute", right: 0, top: 1, width: 44, height: 44, border: 0, background: "transparent" }}
                            aria-label={showPw ? "Hide password" : "Show password"}
                            onClick={() => setShowPw((s) => !s)}
                          >
                            <Icon name={showPw ? "eyeOff" : "eye"} size={18} />
                          </button>
                        </div>
                        {errors.newPassword ? (
                          <span className="errtext" role="alert">{errors.newPassword}</span>
                        ) : null}
                      </div>
                    ) : null}
                  </>
                ) : null}
              </>
            )}

            <Button variant="primary" type="submit" busy={busy} style={{ width: "100%" }}>
              {busy
                ? busyLabel
                : signup
                  ? "Create account"
                  : signinMethod === "password"
                    ? "Sign in"
                    : !otpSentTo
                      ? "Send verification code"
                      : signinMethod === "reset"
                        ? "Verify and update password"
                        : "Verify and sign in"}
            </Button>
          </form>

          <p className="meta" style={{ margin: 0, textAlign: "center", fontSize: 13.5 }}>
            {signup ? "Already have an account? " : "New to Petrol Partner? "}
            <button
              type="button"
              className="textbtn"
              style={{ minHeight: 32 }}
              onClick={() => switchMode(signup ? "signin" : "signup")}
              disabled={busy}
            >
              {signup ? "Sign in" : "Create an account"}
            </button>
          </p>
        </>
      )}
    </Modal>
  );
}
