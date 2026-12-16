export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(status: number, code: string, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

/** The server's own message when there is one, otherwise a plain fallback. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback;
}

/**
 * A failed save's messages under the form fields they belong to. A message for a field the form
 * does not show, or no field messages at all, becomes one message for the whole form.
 */
export function placeFieldErrors<F extends string>(
  error: unknown,
  fields: readonly F[],
  fallback: string,
): Partial<Record<F | "form", string>> {
  const sent = error instanceof ApiClientError ? (error.fieldErrors ?? {}) : {};
  const placed: Partial<Record<F | "form", string>> = {};
  let unplaced = false;
  for (const [field, message] of Object.entries(sent)) {
    const known = fields.find((f) => f === field);
    if (known) placed[known] = message;
    else unplaced = true;
  }
  if (unplaced || Object.keys(placed).length === 0) placed.form = errorMessage(error, fallback);
  return placed;
}
