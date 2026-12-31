/**
 * The exchange rate hidden in a price quoted in dollars and colones. Every amount is an exact integer of a fixed
 * scale (`bigint`), so no floating-point error reaches the totals: prices in cents, rates in ten-thousandths.
 *
 * U = price in dollars, C = price in colones, T = exchange rate in colones per dollar.
 */

/** Decimals a price may have: cents. */
export const PRICE_SCALE = 2;
/** Decimals an exchange rate may have: banks and cards quote up to four. */
export const RATE_SCALE = 4;

/** Up to 999 999 999,99 of either currency. */
export const MAX_PRICE = 999_999_999.99;
/** ₡10 000 per dollar: far above any real rate, and keeps every total below 2^53 cents. */
export const MAX_RATE = 10_000;

export type AmountError =
  | "empty"
  | "invalid"
  | "ambiguous"
  | "too-many-decimals"
  | "not-positive"
  | "too-large";

export type AmountResult =
  | { readonly ok: true; readonly units: bigint }
  | { readonly ok: false; readonly error: AmountError };

const PLAIN = /^(\d*)(?:[.,](\d*))?$/;
const SIGNED = /^[-−+]/;

const pow10 = (exponent: number) => 10n ** BigInt(exponent);

function parseScaled(text: string, scale: number, max: number): AmountResult {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, error: "empty" };
  if (SIGNED.test(trimmed)) {
    return PLAIN.test(trimmed.slice(1)) && /\d/.test(trimmed)
      ? {
          ok: false,
          error: trimmed.startsWith("+") ? "invalid" : "not-positive",
        }
      : { ok: false, error: "invalid" };
  }
  if ((trimmed.match(/[.,]/g)?.length ?? 0) > 1) {
    return { ok: false, error: "ambiguous" };
  }
  const match = PLAIN.exec(trimmed);
  if (!match || !/\d/.test(trimmed)) return { ok: false, error: "invalid" };

  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  if (fraction.length > scale) {
    // `48.000` or `1,500`: a thousands separator or a decimal one? Ask instead of guessing.
    const looksGrouped = fraction.length === 3 && /^[1-9]\d{0,2}$/.test(whole);
    return {
      ok: false,
      error: looksGrouped ? "ambiguous" : "too-many-decimals",
    };
  }

  const units =
    BigInt(whole || "0") * pow10(scale) +
    BigInt((fraction || "0").padEnd(scale, "0"));
  if (units <= 0n) return { ok: false, error: "not-positive" };
  if (units > BigInt(Math.round(max * 10 ** scale))) {
    return { ok: false, error: "too-large" };
  }
  return { ok: true, units };
}

/**
 * A price typed by a person, in cents. Comma or dot for the decimals and no thousands separators: `48.000` is
 * rejected as ambiguous rather than read as 48 or as 48 000.
 */
export function parsePrice(text: string): AmountResult {
  return parseScaled(text, PRICE_SCALE, MAX_PRICE);
}

/** An exchange rate in colones per dollar, in ten-thousandths of a colón. */
export function parseRate(text: string): AmountResult {
  return parseScaled(text, RATE_SCALE, MAX_RATE);
}

/** `n / d` rounded half away from zero; `d` is positive. */
function divRound(n: bigint, d: bigint): bigint {
  const half = d / 2n;
  return n >= 0n ? (n + half) / d : -((-n + half) / d);
}

/** Exact decimal text of scaled units, without trailing zeros: `4513700n, 4` → `451.37`. */
export function unitsToDecimal(
  units: bigint,
  scale: number,
  separator = ".",
): string {
  const negative = units < 0n;
  const digits = (negative ? -units : units)
    .toString()
    .padStart(scale + 1, "0");
  const whole = digits.slice(0, digits.length - scale);
  const fraction = digits.slice(digits.length - scale).replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `${separator}${fraction}` : ""}`;
}

/** Scaled units as a JavaScript number of the same scale, safe below 2^53. */
const toNumber = (units: bigint) => Number(units);

export type Verdict = "usd" | "crc" | "tie";

export interface Prices {
  /** U, in cents of a dollar. */
  readonly usd: bigint;
  /** C, in céntimos. */
  readonly crc: bigint;
}

export type ImpliedRateResult =
  | { readonly ok: true; readonly hundredths: number }
  | { readonly ok: false; readonly error: "out-of-range" };

/** C ÷ U: the colones per dollar the store applies, in hundredths of a colón. */
export function impliedRate({ usd, crc }: Prices): ImpliedRateResult {
  const hundredths = divRound(crc * 100n, usd);
  return hundredths > 0n && hundredths <= BigInt(MAX_RATE * 100)
    ? { ok: true, hundredths: toNumber(hundredths) }
    : { ok: false, error: "out-of-range" };
}

export interface Comparison {
  /** C ÷ U, in hundredths of a colón: also the break-even rate. */
  readonly impliedRate: number;
  /** C, in céntimos. */
  readonly payInColones: number;
  /** U × T rounded to the céntimo: what the dollars cost in colones. */
  readonly payInDollars: number;
  /** C − U × T, in céntimos: positive when paying in dollars is cheaper. */
  readonly difference: number;
  /** 100 × difference ÷ (U × T), in hundredths of a percentage point. */
  readonly percent: number;
  /** (C ÷ U) − T, in hundredths of a colón. */
  readonly perDollar: number;
  readonly verdict: Verdict;
}

export type ComparisonResult =
  | { readonly ok: true; readonly value: Comparison }
  | { readonly ok: false; readonly error: "out-of-range" };

/**
 * Compares paying C colones with buying U dollars at T colones each (`rate` in ten-thousandths). Totals are rounded to
 * the céntimo before they are compared.
 */
export function compareCurrencies(
  prices: Prices,
  rate: bigint,
): ComparisonResult {
  const implied = impliedRate(prices);
  if (!implied.ok || rate <= 0n) return { ok: false, error: "out-of-range" };

  const { usd, crc } = prices;
  // cents × ten-thousandths = 10^-6 colones; ÷ 10^4 → céntimos.
  const exactDollars = usd * rate;
  const payInDollars = divRound(exactDollars, pow10(RATE_SCALE));
  if (payInDollars <= 0n) return { ok: false, error: "out-of-range" };

  const difference = crc - payInDollars;
  const verdict: Verdict =
    difference > 0n ? "usd" : difference < 0n ? "crc" : "tie";
  return {
    ok: true,
    value: {
      impliedRate: implied.hundredths,
      payInColones: toNumber(crc),
      payInDollars: toNumber(payInDollars),
      difference: toNumber(difference),
      percent: toNumber(divRound(difference * 10_000n, payInDollars)),
      // (C·10^4 − U·T) is in 10^-6 colones per cent of a dollar; ÷ (100 · U) → hundredths of a colón per dollar.
      perDollar: toNumber(
        divRound(crc * pow10(RATE_SCALE) - exactDollars, 100n * usd),
      ),
      verdict,
    },
  };
}

/** Where the rate of a comparison comes from. */
export type RateSource = "manual" | "shared" | "reference";

export interface RateChoice {
  readonly source: RateSource;
  readonly units: bigint;
}

/**
 * The rate to compare with: the person's own bank or card rate first, then the one of a shared link, then the
 * official reference. `undefined` when there is none yet.
 */
export function chooseRate(candidates: {
  readonly manual?: bigint;
  readonly shared?: bigint;
  readonly reference?: bigint;
}): RateChoice | undefined {
  if (candidates.manual !== undefined)
    return { source: "manual", units: candidates.manual };
  if (candidates.shared !== undefined)
    return { source: "shared", units: candidates.shared };
  if (candidates.reference !== undefined)
    return { source: "reference", units: candidates.reference };
  return undefined;
}

export interface SharedState {
  readonly usd: bigint;
  readonly crc: bigint;
  readonly rate?: bigint;
}

/** `usd=100&crc=48000&tc=451.37`: the fragment of a shared link. */
export function serializeShared({ usd, crc, rate }: SharedState): string {
  const params = new URLSearchParams({
    usd: unitsToDecimal(usd, PRICE_SCALE),
    crc: unitsToDecimal(crc, PRICE_SCALE),
  });
  if (rate !== undefined) params.set("tc", unitsToDecimal(rate, RATE_SCALE));
  return params.toString();
}

/**
 * Reads the fragment of a shared link (with or without `#`). Both prices must be valid or the link is ignored; an
 * invalid rate is dropped and the official reference is used instead.
 */
export function parseShared(fragment: string): SharedState | undefined {
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  const usd = parsePrice(params.get("usd") ?? "");
  const crc = parsePrice(params.get("crc") ?? "");
  if (!usd.ok || !crc.ok) return undefined;
  if (!impliedRate({ usd: usd.units, crc: crc.units }).ok) return undefined;
  const rate = parseRate(params.get("tc") ?? "");
  return rate.ok
    ? { usd: usd.units, crc: crc.units, rate: rate.units }
    : { usd: usd.units, crc: crc.units };
}
