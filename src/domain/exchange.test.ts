import { describe, expect, it } from "vitest";
import {
  chooseRate,
  compareCurrencies,
  impliedRate,
  parsePrice,
  parseRate,
  parseShared,
  serializeShared,
  unitsToDecimal,
} from "./exchange";

const units = (result: ReturnType<typeof parsePrice>) => {
  if (!result.ok) throw new Error(result.error);
  return result.units;
};
const prices = (usd: string, crc: string) => ({
  usd: units(parsePrice(usd)),
  crc: units(parsePrice(crc)),
});
const compare = (usd: string, crc: string, rate: string) => {
  const result = compareCurrencies(prices(usd, crc), units(parseRate(rate)));
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

describe("parsePrice", () => {
  it.each([
    ["100", 10000n],
    ["48000", 4800000n],
    ["12,5", 1250n],
    ["12.55", 1255n],
    ["  7 ", 700n],
    ["12,", 1200n],
    [",5", 50n],
  ])("reads %j", (text, expected) => {
    expect(parsePrice(text)).toEqual({ ok: true, units: expected });
  });

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["abc", "invalid"],
    [".", "invalid"],
    ["-", "invalid"],
    ["+5", "invalid"],
    ["1e3", "invalid"],
    ["-5", "not-positive"],
    ["−5", "not-positive"],
    ["0", "not-positive"],
    ["0,00", "not-positive"],
    ["48.000", "ambiguous"],
    ["1,500", "ambiguous"],
    ["1.234,56", "ambiguous"],
    ["1.000.000", "ambiguous"],
    ["12,345", "ambiguous"],
    ["12,3456", "too-many-decimals"],
    ["0,125", "too-many-decimals"],
    ["1000000000", "too-large"],
  ])("rejects %j as %s", (text, error) => {
    expect(parsePrice(text)).toEqual({ ok: false, error });
  });
});

describe("parseRate", () => {
  it("keeps up to four decimals, with either separator", () => {
    expect(parseRate("451,37")).toEqual({ ok: true, units: 4513700n });
    expect(parseRate("461.2345")).toEqual({ ok: true, units: 4612345n });
    expect(parseRate("451,370")).toEqual({ ok: true, units: 4513700n });
  });

  it("rejects five decimals, zero and absurd rates", () => {
    expect(parseRate("451,12345")).toEqual({
      ok: false,
      error: "too-many-decimals",
    });
    expect(parseRate("0")).toEqual({ ok: false, error: "not-positive" });
    expect(parseRate("10000,01")).toEqual({ ok: false, error: "too-large" });
  });
});

describe("unitsToDecimal", () => {
  it("writes exact decimals without trailing zeros", () => {
    expect(unitsToDecimal(4513700n, 4)).toBe("451.37");
    expect(unitsToDecimal(4800000n, 2)).toBe("48000");
    expect(unitsToDecimal(5n, 2)).toBe("0.05");
    expect(unitsToDecimal(-1250n, 2, ",")).toBe("-12,5");
  });
});

describe("impliedRate", () => {
  it("divides colones by dollars, to the hundredth", () => {
    expect(impliedRate(prices("100", "48000"))).toEqual({
      ok: true,
      hundredths: 48000,
    });
    expect(impliedRate(prices("3", "100"))).toEqual({
      ok: true,
      hundredths: 3333,
    });
  });

  it("rejects rates that round to zero or are absurd", () => {
    expect(impliedRate(prices("999999999", "1"))).toEqual({
      ok: false,
      error: "out-of-range",
    });
    expect(impliedRate(prices("0,01", "999999"))).toEqual({
      ok: false,
      error: "out-of-range",
    });
  });
});

describe("compareCurrencies", () => {
  it("case 1: the store's ₡480 against a reference of ₡451,37 favours dollars", () => {
    expect(compare("100", "48000", "451.37")).toEqual({
      impliedRate: 48000,
      payInColones: 4800000,
      payInDollars: 4513700,
      difference: 286300,
      percent: 634,
      perDollar: 2863,
      verdict: "usd",
    });
  });

  it("case 2: the same rate is a tie", () => {
    const result = compare("100", "48000", "480");
    expect(result.verdict).toBe("tie");
    expect(result.difference).toBe(0);
    expect(result.percent).toBe(0);
    expect(result.perDollar).toBe(0);
  });

  it("case 3: a reference of ₡490 makes colones ₡1.000 cheaper", () => {
    const result = compare("100", "48000", "490");
    expect(result.verdict).toBe("crc");
    expect(result.difference).toBe(-100000);
    expect(result.percent).toBe(-204);
    expect(result.perDollar).toBe(-1000);
  });

  it("is exact with decimals that break floating point", () => {
    // 0.1 × 3 in floats is 0.30000000000000004.
    const result = compare("0,1", "0,3", "3");
    expect(result.payInDollars).toBe(30);
    expect(result.verdict).toBe("tie");
    expect(compare("19,99", "10000", "455,5").payInDollars).toBe(910545);
  });

  it("compares the totals rounded to the céntimo", () => {
    // $0,01 × ₡0,0049 = ₡0,000049, which rounds to nothing.
    expect(
      compareCurrencies(prices("0,01", "1"), units(parseRate("0,0049"))),
    ).toEqual({ ok: false, error: "out-of-range" });
    expect(compare("1,23", "560", "455,555").payInDollars).toBe(56033);
  });

  it("rejects a non-positive rate", () => {
    expect(compareCurrencies(prices("100", "48000"), 0n)).toEqual({
      ok: false,
      error: "out-of-range",
    });
  });
});

describe("chooseRate", () => {
  it("prefers the manual rate, then the shared one, then the reference", () => {
    expect(chooseRate({ manual: 1n, shared: 2n, reference: 3n })).toEqual({
      source: "manual",
      units: 1n,
    });
    expect(chooseRate({ shared: 2n, reference: 3n })).toEqual({
      source: "shared",
      units: 2n,
    });
    expect(chooseRate({ reference: 3n })).toEqual({
      source: "reference",
      units: 3n,
    });
    expect(chooseRate({})).toBeUndefined();
  });
});

describe("shared links", () => {
  it("round-trips prices and rate", () => {
    const state = { usd: 10000n, crc: 4800000n, rate: 4513700n };
    const fragment = serializeShared(state);
    expect(fragment).toBe("usd=100&crc=48000&tc=451.37");
    expect(parseShared(`#${fragment}`)).toEqual(state);
    expect(serializeShared({ usd: 1250n, crc: 600000n })).toBe(
      "usd=12.5&crc=6000",
    );
  });

  it("drops an invalid rate and keeps the prices", () => {
    expect(parseShared("usd=100&crc=48000&tc=-3")).toEqual({
      usd: 10000n,
      crc: 4800000n,
    });
  });

  it.each([
    "",
    "#",
    "usd=100",
    "usd=abc&crc=48000",
    "usd=0&crc=48000",
    "usd=-100&crc=48000&tc=451.37",
    "usd=100&crc=48.000",
    "usd=999999999&crc=1",
    "usd=1e3&crc=48000",
  ])("ignores the tampered fragment %j", (fragment) => {
    expect(parseShared(fragment)).toBeUndefined();
  });
});
