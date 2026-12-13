import { ApiClientError } from "@/lib/api/errors";

export interface FormFailure {
  /** Messages for individual fields, keyed by field name. */
  fields: Record<string, string>;
  /** A message for the whole form when no field is to blame. */
  message: string | null;
}

/** Splits a failed request into field messages and one form-level message. */
export function describeFailure(error: unknown): FormFailure {
  if (!(error instanceof ApiClientError)) {
    return { fields: {}, message: "Something went wrong. Please try again." };
  }
  const fields = error.fieldErrors ?? {};
  return { fields, message: Object.keys(fields).length > 0 ? null : error.message };
}
