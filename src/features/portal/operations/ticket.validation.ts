import type { FieldErrors } from "@/lib/validation";

export type TicketErrors = FieldErrors<"title">;

export function validateTicket(value: (name: string) => string): TicketErrors {
  const errors: TicketErrors = {};
  if (value("title").length < 3) errors.title = "Describe what needs attention.";
  return errors;
}
