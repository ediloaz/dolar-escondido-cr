import type { ReferenceRate } from "@/domain/reference";
import { parseHaciendaRate } from "@/domain/reference";
import { readStored, writeStored } from "./storage";

/**
 * The official dollar rate of the Ministerio de Hacienda, read from the browser (the API answers with
 * `Access-Control-Allow-Origin: *`). Only this fixed URL is requested: no amount typed on the page ever leaves it.
 */
export const HACIENDA_RATE_URL =
  "https://api.hacienda.go.cr/indicadores/tc/dolar";
export const HACIENDA_DOCS_URL = "https://api.hacienda.go.cr/docs";

const CACHE_KEY = "dolar-escondido:hacienda";
/** The rate changes once a day: one request every half hour per browser is plenty. */
export const FRESH_FOR_MS = 30 * 60 * 1000;
/** A cached rate older than this is not shown, even when the API fails. */
export const STALE_FOR_MS = 3 * 24 * 60 * 60 * 1000;
export const TIMEOUT_MS = 8000;

export type ReferenceFailure =
  "timeout" | "rate-limited" | "http" | "network" | "invalid";

export type ReferenceResult =
  | {
      readonly ok: true;
      readonly rate: ReferenceRate;
      /** The API failed and this is the last rate it gave, within `STALE_FOR_MS`. */
      readonly stale?: ReferenceFailure;
    }
  | { readonly ok: false; readonly error: ReferenceFailure };

interface CachedBody {
  readonly fetchedAt: number;
  readonly body: unknown;
}

const isCachedBody = (value: unknown): value is CachedBody =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as CachedBody).fetchedAt === "number" &&
  "body" in value;

export interface LoadOptions {
  readonly fetchImpl?: typeof fetch;
  readonly now?: () => number;
  readonly timeoutMs?: number;
}

async function request(
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<
  { ok: true; body: unknown } | { ok: false; error: ReferenceFailure }
> {
  let response: Response;
  try {
    response = await fetchImpl(HACIENDA_RATE_URL, {
      headers: { Accept: "application/json" },
      credentials: "omit",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    // By name: the abort reason may come from another realm, where `instanceof DOMException` fails.
    const name =
      typeof error === "object" && error !== null && "name" in error
        ? error.name
        : undefined;
    const timedOut = name === "TimeoutError" || name === "AbortError";
    return { ok: false, error: timedOut ? "timeout" : "network" };
  }
  if (response.status === 429) return { ok: false, error: "rate-limited" };
  if (!response.ok) return { ok: false, error: "http" };
  try {
    return { ok: true, body: await response.json() };
  } catch {
    return { ok: false, error: "invalid" };
  }
}

/** The reference rate: from the cache while fresh, else from the API, else the last valid one if recent. */
export async function loadReferenceRate({
  fetchImpl = fetch,
  now = Date.now,
  timeoutMs = TIMEOUT_MS,
}: LoadOptions = {}): Promise<ReferenceResult> {
  const cached = readStored<CachedBody | null>(CACHE_KEY, isCachedBody, null);
  const cachedRate = cached ? parseHaciendaRate(cached.body) : undefined;
  const age = cached ? now() - cached.fetchedAt : Infinity;
  if (cachedRate && age >= 0 && age < FRESH_FOR_MS) {
    return { ok: true, rate: cachedRate };
  }

  const fetched = await request(fetchImpl, timeoutMs);
  const rate = fetched.ok ? parseHaciendaRate(fetched.body) : undefined;
  if (fetched.ok && rate) {
    writeStored(CACHE_KEY, { fetchedAt: now(), body: fetched.body });
    return { ok: true, rate };
  }

  const error: ReferenceFailure = fetched.ok ? "invalid" : fetched.error;
  return cachedRate && age >= 0 && age < STALE_FOR_MS
    ? { ok: true, rate: cachedRate, stale: error }
    : { ok: false, error };
}

let inflight: Promise<ReferenceResult> | null = null;

/** `loadReferenceRate` shared by every caller of the page, so a remount never sends a second request. */
export function referenceRateOnce(): Promise<ReferenceResult> {
  inflight ??= loadReferenceRate();
  return inflight;
}
