/**
 * Small, dependency-free HTTP helpers for the music providers:
 * - `RateLimiter`: serialises request starts so they are at least `minIntervalMs` apart
 *   (iTunes allows roughly 20 requests/minute).
 * - `fetchJson`: timeout via AbortController, retries with exponential backoff on
 *   network errors / timeouts / 429 / 5xx, honouring `Retry-After`.
 */

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export type Sleep = (ms: number) => Promise<void>;

export const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly retryable = false,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export class RateLimiter {
  private nextSlot = 0;
  private chain: Promise<void> = Promise.resolve();

  constructor(
    private readonly minIntervalMs: number,
    private readonly now: () => number = Date.now,
    private readonly sleep: Sleep = defaultSleep,
  ) {}

  /** Resolves when the caller may start its request. Calls are served in FIFO order. */
  acquire(): Promise<void> {
    const turn = this.chain.then(async () => {
      const wait = this.nextSlot - this.now();
      if (wait > 0) await this.sleep(wait);
      this.nextSlot = this.now() + this.minIntervalMs;
    });
    this.chain = turn.catch(() => undefined);
    return turn;
  }
}

export interface FetchJsonOptions {
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  /** Extra attempts after the first one. */
  retries?: number;
  /** Base delay for exponential backoff (doubles each attempt). */
  backoffMs?: number;
  /** Upper bound for a single backoff / Retry-After wait. */
  maxBackoffMs?: number;
  limiter?: RateLimiter;
  sleep?: Sleep;
  /** HTTP statuses worth retrying. */
  retryStatuses?: number[];
  /** Label used in error messages (never includes the URL, which may carry an API key). */
  label?: string;
}

const DEFAULT_RETRY_STATUSES = [408, 425, 429, 500, 502, 503, 504];

const retryAfterMs = (res: Response): number | null => {
  const header = res.headers.get("retry-after");
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
};

export const fetchJson = async <T>(url: string, options: FetchJsonOptions = {}): Promise<T> => {
  const {
    fetchImpl = (input, init) => fetch(input, init),
    timeoutMs = 8000,
    retries = 2,
    backoffMs = 500,
    maxBackoffMs = 10_000,
    limiter,
    sleep = defaultSleep,
    retryStatuses = DEFAULT_RETRY_STATUSES,
    label = "provider",
  } = options;

  let lastError: ProviderError = new ProviderError(`${label}: request failed`);
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (limiter) await limiter.acquire();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let waitOverride: number | null = null;
    try {
      const res = await fetchImpl(url, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (res.ok) {
        try {
          return (await res.json()) as T;
        } catch {
          throw new ProviderError(`${label}: invalid JSON response`, res.status, false);
        }
      }
      const retryable = retryStatuses.includes(res.status);
      lastError = new ProviderError(`${label}: HTTP ${res.status}`, res.status, retryable);
      if (!retryable) throw lastError;
      waitOverride = retryAfterMs(res);
    } catch (err) {
      if (err instanceof ProviderError && !err.retryable) throw err;
      if (!(err instanceof ProviderError)) {
        const aborted = (err as Error)?.name === "AbortError";
        lastError = new ProviderError(`${label}: ${aborted ? `timed out after ${timeoutMs}ms` : "network error"}`, undefined, true);
      }
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) {
      await sleep(Math.min(maxBackoffMs, waitOverride ?? backoffMs * 2 ** attempt));
    }
  }
  throw lastError;
};
