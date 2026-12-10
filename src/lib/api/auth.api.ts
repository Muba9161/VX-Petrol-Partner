import type { AuthMembership, AuthOrganization, AuthUser, Role } from "@/types/domain";
import { apiFetch } from "./client";

export interface AuthSessionPayload {
  user: AuthUser;
  organization: AuthOrganization | null;
  memberships: AuthMembership[];
}

export interface InvitePreviewPayload {
  organizationName: string;
  outletName: string | null;
  role: Role;
  maskedMobile: string;
  inviteeName: string;
  hasExistingAccount: boolean;
}

export function registerApi(input: {
  name: string;
  email: string;
  mobile: string;
  password: string;
  organizationName?: string;
  termsAccepted: boolean;
}) {
  return apiFetch<AuthSessionPayload>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginApi(input: { identity: string; password: string }) {
  return apiFetch<AuthSessionPayload>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function requestOtpApi(input: {
  email: string;
  purpose: "login" | "password_reset";
}) {
  return apiFetch<{ message: string; expiresInSeconds: number }>("/api/v1/auth/otp/request", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function verifyOtpApi(input: {
  email: string;
  purpose: "login" | "password_reset";
  code: string;
  newPassword?: string;
}) {
  return apiFetch<AuthSessionPayload | { reset: true; message: string }>(
    "/api/v1/auth/otp/verify",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function getInvitePreviewApi(token: string) {
  return apiFetch<InvitePreviewPayload>(
    `/api/v1/auth/invite/accept?token=${encodeURIComponent(token)}`,
  );
}

export function acceptInviteApi(input: { token: string; password: string }) {
  return apiFetch<AuthSessionPayload>("/api/v1/auth/invite/accept", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logoutApi() {
  return apiFetch<{ loggedOut: boolean }>("/api/v1/auth/logout", {
    method: "POST",
  });
}

export function meApi() {
  return apiFetch<AuthSessionPayload>("/api/v1/auth/me");
}
