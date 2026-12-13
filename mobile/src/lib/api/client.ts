import type { z } from "zod";
import { getApiBaseUrl } from "./config";
import { ApiClientError } from "./errors";

const REQUEST_TIMEOUT_MS = 15_000;

interface ApiErrorBody {
  error?: { code?: string; message?: string; fieldErrors?: Record<string, string> };
}

export interface ApiClientOptions {
  baseUrl?: string;
  /** Returns the current session token, or null when signed out. */
  getToken: () => string | null;
  /** Called when the server rejects a request that carried a token (expired or revoked session). */
  onUnauthorized?: () => void;
  fetchImpl?: typeof fetch;
}

export interface RequestOptions<T> {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Validates the `data` part of the response; a mismatch becomes INVALID_RESPONSE. */
  schema?: z.ZodType<T>;
  signal?: AbortSignal;
}

export interface ApiClient {
  request<T>(path: string, options?: RequestOptions<T>): Promise<T>;
}

function networkError(): ApiClientError {
  return new ApiClientError(
    0,
    "NETWORK_ERROR",
    "Can't reach the server. Check your connection and try again.",
  );
}

/**
 * One client for every backend call. It sends `X-Client: mobile` so the server returns session
 * tokens in the body, adds the Bearer token, and unwraps the `{ data }` / `{ error }` envelope.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const doFetch = options.fetchImpl ?? fetch;

  async function request<T>(path: string, req: RequestOptions<T> = {}): Promise<T> {
    const token = options.getToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    req.signal?.addEventListener("abort", () => controller.abort());

    let res: Response;
    try {
      res = await doFetch(`${options.baseUrl ?? getApiBaseUrl()}${path}`, {
        method: req.method ?? (req.body === undefined ? "GET" : "POST"),
        headers: {
          "X-Client": "mobile",
          Accept: "application/json",
          ...(req.body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: req.body === undefined ? undefined : JSON.stringify(req.body),
        signal: controller.signal,
      });
    } catch {
      throw networkError();
    } finally {
      clearTimeout(timer);
    }

    const payload = (await res.json().catch(() => null)) as
      | { data: unknown }
      | ApiErrorBody
      | null;

    if (!res.ok) {
      if (res.status === 401 && token) options.onUnauthorized?.();
      const error = payload && "error" in payload ? payload.error : undefined;
      throw new ApiClientError(
        res.status,
        error?.code ?? "REQUEST_FAILED",
        error?.message ?? "Request failed. Please try again.",
        error?.fieldErrors,
      );
    }

    if (!payload || !("data" in payload)) {
      throw new ApiClientError(res.status, "INVALID_RESPONSE", "Unexpected server response.");
    }

    if (!req.schema) return payload.data as T;
    const parsed = req.schema.safeParse(payload.data);
    if (!parsed.success) {
      throw new ApiClientError(res.status, "INVALID_RESPONSE", "Unexpected server response.");
    }
    return parsed.data;
  }

  return { request };
}
