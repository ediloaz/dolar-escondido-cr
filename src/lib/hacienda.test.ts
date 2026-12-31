import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FRESH_FOR_MS,
  HACIENDA_RATE_URL,
  loadReferenceRate,
  STALE_FOR_MS,
} from "./hacienda";

const body = {
  venta: { fecha: "2026-12-30", valor: 451.37 },
  compra: { fecha: "2026-12-30", valor: 446.27 },
};
const rate = { sell: 4513700n, buy: 4462700n, date: "2026-12-30" };
const NOW = 1_800_000_000_000;

const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const fetching = (respond: () => Promise<Response>) =>
  vi.fn<typeof fetch>(respond);
const cache = (fetchedAt: number, value: unknown = body) =>
  localStorage.setItem(
    "dolar-escondido:hacienda",
    JSON.stringify({ fetchedAt, body: value }),
  );

afterEach(() => localStorage.clear());

describe("loadReferenceRate", () => {
  it("asks only the fixed URL, without cookies, and caches the answer", async () => {
    const fetchImpl = fetching(() => Promise.resolve(json(body)));
    await expect(
      loadReferenceRate({ fetchImpl, now: () => NOW }),
    ).resolves.toEqual({ ok: true, rate });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe(HACIENDA_RATE_URL);
    expect(init?.credentials).toBe("omit");
    expect(init?.signal).toBeInstanceOf(AbortSignal);

    await loadReferenceRate({ fetchImpl, now: () => NOW + FRESH_FOR_MS - 1 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("asks again once the cache is old", async () => {
    cache(NOW - FRESH_FOR_MS);
    const fetchImpl = fetching(() => Promise.resolve(json(body)));
    await loadReferenceRate({ fetchImpl, now: () => NOW });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["rate-limited", () => Promise.resolve(json({}, 429))],
    ["http", () => Promise.resolve(json({}, 503))],
    ["invalid", () => Promise.resolve(json({ venta: "?" }))],
    ["invalid", () => Promise.resolve(new Response("<html>", { status: 200 }))],
    ["network", () => Promise.reject(new TypeError("Failed to fetch"))],
    [
      "timeout",
      () => Promise.reject(new DOMException("timed out", "TimeoutError")),
    ],
  ] as const)("reports %s without a rate", async (error, respond) => {
    await expect(
      loadReferenceRate({ fetchImpl: fetching(respond), now: () => NOW }),
    ).resolves.toEqual({
      ok: false,
      error,
    });
    expect(localStorage.length).toBe(0);
  });

  it("falls back to a recent cached rate, flagged as stale", async () => {
    cache(NOW - FRESH_FOR_MS * 4);
    const fetchImpl = fetching(() => Promise.resolve(json({}, 429)));
    await expect(
      loadReferenceRate({ fetchImpl, now: () => NOW }),
    ).resolves.toEqual({
      ok: true,
      rate,
      stale: "rate-limited",
    });
  });

  it("never shows a cached rate that is too old or invalid", async () => {
    cache(NOW - STALE_FOR_MS);
    const down = fetching(() => Promise.resolve(json({}, 500)));
    await expect(
      loadReferenceRate({ fetchImpl: down, now: () => NOW }),
    ).resolves.toEqual({ ok: false, error: "http" });
    cache(NOW, { venta: 1 });
    await expect(
      loadReferenceRate({ fetchImpl: down, now: () => NOW }),
    ).resolves.toEqual({ ok: false, error: "http" });
  });

  it("aborts a request that takes too long", async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
        }),
    );
    const pending = loadReferenceRate({
      fetchImpl,
      now: () => NOW,
      timeoutMs: 100,
    });
    await vi.advanceTimersByTimeAsync(150);
    await expect(pending).resolves.toEqual({ ok: false, error: "timeout" });
    vi.useRealTimers();
  });
});
