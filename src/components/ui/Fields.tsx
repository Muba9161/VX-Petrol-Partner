"use client";

import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Icon } from "./Icon";

interface FieldShell { label: string; error?: string; hint?: string; right?: ReactNode }

/** id of the element that describes the control: the error when shown, otherwise the hint. */
const describedBy = (id: string, error?: string, hint?: string) => (error ? `${id}-err` : hint ? `${id}-hint` : undefined);

function Shell({ id, label, error, hint, right, children }: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        <span>{label}</span>
        {right}
      </label>
      {children}
      {hint && !error ? <span className="meta" id={`${id}-hint`}>{hint}</span> : null}
      {error ? <span className="errtext" role="alert" id={`${id}-err`}>{error}</span> : null}
    </div>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

export function TextField({ label, error, hint, right, ...rest }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} right={right}>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} {...rest} />
    </Shell>
  );
}

/** Indian mobile number: fixed +91 prefix and 10 digits. */
export function MobileField({ label = "Mobile number", error, hint, ...rest }: Partial<FieldShell> & InputProps) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <div className="flex gap-2">
        <span className="prefix" aria-hidden="true">+91</span>
        <input
          id={id} type="tel" inputMode="numeric" maxLength={10} autoComplete="tel-national" placeholder="10-digit mobile number"
          className="input" aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} {...rest}
        />
      </div>
    </Shell>
  );
}

/** Password input with a show / hide toggle. */
export function PasswordField({ label = "Password", error, hint, right, ...rest }: Partial<FieldShell> & InputProps) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <Shell id={id} label={label} error={error} hint={hint} right={right}>
      <div className="relative">
        <input
          id={id} type={show ? "text" : "password"} className="input pr-[54px]"
          aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} {...rest}
        />
        <button type="button" className="reveal" aria-label={show ? "Hide password" : "Show password"} aria-controls={id} onClick={() => setShow((s) => !s)}>
          <Icon name={show ? "eyeOff" : "eye"} size={18} />
        </button>
      </div>
    </Shell>
  );
}

export function SelectField({ label, error, hint, children, ...rest }: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <select id={id} className="input select" aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} {...rest}>{children}</select>
    </Shell>
  );
}

export function TextArea({ label, error, hint, ...rest }: FieldShell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <textarea id={id} className="input" aria-invalid={!!error} aria-describedby={describedBy(id, error, hint)} {...rest} />
    </Shell>
  );
}
