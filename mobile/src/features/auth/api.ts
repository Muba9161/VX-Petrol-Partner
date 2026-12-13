import { api } from "@/lib/api/instance";
import {
  codeRequestSchema,
  deviceRegistrationSchema,
  passwordResetSchema,
  sessionSchema,
  signInResponseSchema,
  type DeviceRegistration,
  type Session,
  type SignInResponse,
} from "./types";

export interface RegisterInput {
  name: string;
  email: string;
  mobile: string;
  password: string;
  organizationName?: string;
  termsAccepted: boolean;
}

export type CodePurpose = "login" | "password_reset";

export interface AuthApi {
  login(input: { identity: string; password: string }): Promise<SignInResponse>;
  register(input: RegisterInput): Promise<SignInResponse>;
  me(): Promise<Session>;
  requestCode(input: { email: string; purpose: CodePurpose }): Promise<{ message: string }>;
  signInWithCode(input: { email: string; code: string }): Promise<SignInResponse>;
  resetPassword(input: { email: string; code: string; newPassword: string }): Promise<{ message: string }>;
  logout(): Promise<void>;
  registerDevice(input: { name: string; platform: "ios" | "android" }): Promise<DeviceRegistration>;
  deviceLogin(deviceToken: string): Promise<SignInResponse>;
  removeDevice(deviceId: string): Promise<void>;
}

export const authApi: AuthApi = {
  login: (input) =>
    api.request("/api/v1/auth/login", { body: input, schema: signInResponseSchema }),
  register: (input) =>
    api.request("/api/v1/auth/register", { body: input, schema: signInResponseSchema }),
  me: () => api.request("/api/v1/auth/me", { schema: sessionSchema }),
  requestCode: (input) =>
    api.request("/api/v1/auth/otp/request", { body: input, schema: codeRequestSchema }),
  signInWithCode: ({ email, code }) =>
    api.request("/api/v1/auth/otp/verify", {
      body: { email, code, purpose: "login" },
      schema: signInResponseSchema,
    }),
  resetPassword: ({ email, code, newPassword }) =>
    api.request("/api/v1/auth/otp/verify", {
      body: { email, code, newPassword, purpose: "password_reset" },
      schema: passwordResetSchema,
    }),
  logout: async () => {
    await api.request("/api/v1/auth/logout", { method: "POST" });
  },
  registerDevice: (input) =>
    api.request("/api/v1/auth/devices", { body: input, schema: deviceRegistrationSchema }),
  deviceLogin: (deviceToken) =>
    api.request("/api/v1/auth/devices/login", {
      body: { deviceToken },
      schema: signInResponseSchema,
    }),
  removeDevice: async (deviceId) => {
    await api.request(`/api/v1/auth/devices/${encodeURIComponent(deviceId)}`, {
      method: "DELETE",
    });
  },
};
