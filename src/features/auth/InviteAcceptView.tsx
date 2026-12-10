"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Orbs } from "@/components/ui/Orbs";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ApiClientError } from "@/lib/api/client";
import { acceptInviteApi, getInvitePreviewApi, type InvitePreviewPayload } from "@/lib/api/auth.api";

export function InviteAcceptView({ token }: { token: string }) {
  const router = useRouter();
  const [preview, setPreview] = useState<InvitePreviewPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; _form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ destination: string } | null>(null);
  const existingAccount = preview?.hasExistingAccount === true;

  useEffect(() => {
    let active = true;
    getInvitePreviewApi(token)
      .then((data) => {
        if (active) {
          setPreview(data);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof ApiClientError ? err.message : "Unable to verify this invite link.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (existingAccount) {
      if (!password) errs.password = "Enter your password.";
    } else {
      if (password.length < 8) errs.password = "Use at least 8 characters.";
      if (confirm !== password) errs.confirm = "Passwords do not match.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      const session = await acceptInviteApi({ token, password });
      const destination =
        session.memberships.length > 0 && session.memberships.every((m) => m.role === "Fuel attendant")
          ? "/attendant"
          : "/portal";
      setDone({ destination });
      router.refresh();
    } catch (err) {
      setErrors({
        _form: err instanceof ApiClientError ? err.message : "Could not complete your account setup.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pp" style={{ display: "grid", placeItems: "center", padding: "32px 16px" }}>
      <Orbs />
      <main className="layer glass tile-lg" style={{ width: "min(460px, 100%)", borderRadius: 28 }}>
        <div className="wrap" style={{ justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 12, textDecoration: "none", color: "var(--text)" }}>
            <BrandMark size={40} />
            <span className="stack" style={{ gap: 2 }}>
              <span style={{ font: "600 16px/1 var(--font-display)" }}>Petrol Partner</span>
              <span className="kicker" style={{ fontSize: 10 }}>Team invite</span>
            </span>
          </Link>
          <ThemeToggle />
        </div>

        {loading ? (
          <Skeleton rows={3} height={54} />
        ) : loadError || !preview ? (
          <ErrorState text={loadError ?? "This invite link is no longer valid."} />
        ) : done ? (
          <div className="stack g16" style={{ alignItems: "center", textAlign: "center", padding: "8px 0" }}>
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
            <h1 className="h2">{existingAccount ? "Invite accepted" : "Password set"}</h1>
            <p className="lead lead-sm">
              Welcome to {preview.organizationName}. Your {preview.role} access is now active.
            </p>
            <Link href={done.destination} className="btn btn-primary" style={{ width: "100%" }}>
              {done.destination === "/attendant" ? "Open attendant app" : "Open owner portal"}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="stack g16">
            <div className="stack g6">
              <span className="kicker">{preview.organizationName}</span>
              <h1 className="h2">
                {existingAccount ? "Sign in to join" : "Set up your account"}, {preview.inviteeName}
              </h1>
              <p className="lead lead-sm">
                Role: <b>{preview.role}</b>
                {preview.outletName ? ` · ${preview.outletName}` : " · All outlets"} · {preview.maskedMobile}
              </p>
            </div>

            {errors._form ? (
              <div className="banner banner-r" role="alert">
                <Icon name="alert" size={18} />
                <span>{errors._form}</span>
              </div>
            ) : null}

            <div className="field">
              <label className="label" htmlFor="invite-pw">
                {existingAccount ? "Your existing Petrol Partner password" : "Create password"}
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="invite-pw"
                  type={showPw ? "text" : "password"}
                  className="input"
                  style={{ paddingRight: 54 }}
                  placeholder={existingAccount ? "Enter your current password" : "At least 8 characters"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={existingAccount ? "current-password" : "new-password"}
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

            {existingAccount ? null : (
              <div className="field">
                <label className="label" htmlFor="invite-pw-confirm">Confirm password</label>
                <input
                  id="invite-pw-confirm"
                  type={showPw ? "text" : "password"}
                  className="input"
                  placeholder="Re-enter password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                  aria-invalid={!!errors.confirm}
                />
                {errors.confirm ? <span className="errtext" role="alert">{errors.confirm}</span> : null}
              </div>
            )}

            <Button variant="primary" type="submit" busy={busy} style={{ width: "100%" }}>
              {existingAccount
                ? (busy ? "Joining…" : "Sign in and join")
                : (busy ? "Activating account…" : "Set password and continue")}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
