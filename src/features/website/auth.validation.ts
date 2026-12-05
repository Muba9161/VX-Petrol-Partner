import { EMAIL_RE, MOBILE_ERROR, MOBILE_RE, type FieldErrors } from "@/lib/validation";

export type AuthField = "name" | "identity" | "email" | "mobile" | "password" | "terms";
export type AuthErrors = FieldErrors<AuthField>;
type Read = (name: string) => string;

export function validateSignup(value: Read): AuthErrors {
  const errors: AuthErrors = {};
  if (value("name").length < 2) errors.name = "Enter your full name.";
  if (!EMAIL_RE.test(value("email"))) errors.email = "Enter a valid email address.";
  if (!MOBILE_RE.test(value("mobile"))) errors.mobile = MOBILE_ERROR;
  if (value("password").length < 8) errors.password = "Use at least 8 characters.";
  if (!value("terms")) errors.terms = "Accept the terms to continue.";
  return errors;
}

export function validateSignin(value: Read): AuthErrors {
  const errors: AuthErrors = {};
  const identity = value("identity");
  if (!EMAIL_RE.test(identity) && !MOBILE_RE.test(identity)) errors.identity = "Enter your email or 10-digit mobile number.";
  if (!value("password")) errors.password = "Enter your password.";
  return errors;
}
