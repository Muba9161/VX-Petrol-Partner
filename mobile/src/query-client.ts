import { QueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@/lib/api/errors";

/** Retries only transient failures; auth and validation errors are shown straight away. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, error) =>
          failureCount < 2 &&
          (!(error instanceof ApiClientError) || error.status === 0 || error.status >= 500),
      },
    },
  });
}
