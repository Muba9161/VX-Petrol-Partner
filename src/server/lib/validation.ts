import type { z } from "zod";
import { ValidationError, type FieldErrors } from "./http";

export function parseWithSchema<T extends z.ZodTypeAny>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fieldErrors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  const firstMsg = result.error.issues[0]?.message ?? "Invalid request input.";
  throw new ValidationError(firstMsg, fieldErrors);
}
