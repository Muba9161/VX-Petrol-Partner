/** Shared validation rules. Each feature keeps its own form rules in a `*.validation.ts` file. */

/** Indian mobile: 10 digits starting 6-9 (the +91 prefix is fixed in the UI). */
export const MOBILE_RE = /^[6-9]\d{9}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MOBILE_ERROR = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}

/** Trimmed text values of a submitted form, by field name. */
export function readForm(form: HTMLFormElement): (name: string) => string {
  const data = new FormData(form);
  return (name) => String(data.get(name) ?? "").trim();
}
