import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";

/** Don't hammer the API on client errors (4xx); retry transient failures once. */
export const shouldRetry = (failureCount: number, error: unknown): boolean =>
  !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1;

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, refetchOnWindowFocus: false },
    },
  });
