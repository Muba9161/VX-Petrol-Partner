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

export function TextField({
  label,
  error,
  hint,
  right,
  value,
  onChange,
  ...rest
}: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const valueProps =
    onChange !== undefined
      ? { value: value ?? "", onChange }
      : value !== undefined
        ? { value }
        : {};
  return (
    <Shell id={id} label={label} error={error} hint={hint} right={right}>
      <input
        id={id}
        className="input"
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : undefined}
        {...rest}
        {...valueProps}
      />
    </Shell>
  );
}

export function SelectField({
  label,
  error,
  hint,
  children,
  value,
  onChange,
  ...rest
}: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  const valueProps =
    onChange !== undefined
      ? { value: value ?? "", onChange }
      : value !== undefined
        ? { value }
        : {};
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <select id={id} className="input select" aria-invalid={!!error} {...rest} {...valueProps}>
        {children}
      </select>
    </Shell>
  );
}

export function TextArea({
  label,
  error,
  hint,
  value,
  onChange,
  ...rest
}: FieldShell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const valueProps =
    onChange !== undefined
      ? { value: value ?? "", onChange }
      : value !== undefined
        ? { value }
        : {};
  return (
    <Shell id={id} label={label} error={error} hint={hint}>
      <textarea id={id} className="input" aria-invalid={!!error} {...rest} {...valueProps} />
    </Shell>
  );
}
