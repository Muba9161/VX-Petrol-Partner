export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

interface ApiSuccessBody<T> {
  data: T;
}

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    fieldErrors?: Record<string, string>;
  };
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const payload = (await res.json().catch(() => null)) as ApiSuccessBody<T> | ApiErrorBody | null;

  if (!res.ok) {
    const err = payload && "error" in payload ? payload.error : undefined;
    throw new ApiClientError(
      res.status,
      err?.code ?? "REQUEST_FAILED",
      err?.message ?? "Request failed. Please try again.",
      err?.fieldErrors,
    );
  }

  if (!payload || !("data" in payload)) {
    throw new ApiClientError(res.status, "INVALID_RESPONSE", "Unexpected server response.");
  }

  return payload.data;
}
