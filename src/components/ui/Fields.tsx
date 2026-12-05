"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

interface FieldShell { label: string; error?: string; hint?: string; right?: ReactNode }

function Shell({ id, label, error, hint, right, children }: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        <span>{label}</span>
        {right}
      </label>
      {children}
      {hint && !error ? <span className="meta">{hint}</span> : null}
      {error ? <span className="errtext" role="alert" id={`${id}-err`}>{error}</span> : null}
    </div>
  );
}

export function TextField({ label, error, hint, right, ...rest }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} right={right}>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
    </Shell>
  );
}

export function SelectField({ label, error, hint, children, ...rest }: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <select id={id} className="input select" aria-invalid={!!error} {...rest}>{children}</select>
    </Shell>
  );
}

export function TextArea({ label, error, hint, ...rest }: FieldShell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <textarea id={id} className="input" aria-invalid={!!error} {...rest} />
    </Shell>
  );
}
