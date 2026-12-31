import { describe, expect, it } from "vitest";
import { parseHaciendaRate } from "./reference";

const body = {
  venta: { fecha: "2026-12-30", valor: 451.37 },
  compra: { fecha: "2026-12-30", valor: 446.27 },
};

describe("parseHaciendaRate", () => {
  it("reads the sell and buy rates of the day", () => {
    expect(parseHaciendaRate(body)).toEqual({
      sell: 4513700n,
      buy: 4462700n,
      date: "2026-12-30",
    });
  });

  it("accepts a timestamp and keeps its calendar day", () => {
    expect(
      parseHaciendaRate({
        ...body,
        venta: { fecha: "2026-12-30T00:00:00", valor: 451.37 },
      })?.date,
    ).toBe("2026-12-30");
  });

  it.each([
    ["null", null],
    ["an array", [body]],
    ["a missing sell rate", { compra: body.compra }],
    ["a text value", { ...body, venta: { fecha: "2026-12-30", valor: "451" } }],
    ["a zero value", { ...body, venta: { fecha: "2026-12-30", valor: 0 } }],
    [
      "a negative value",
      { ...body, venta: { fecha: "2026-12-30", valor: -1 } },
    ],
    [
      "an infinite value",
      { ...body, venta: { fecha: "2026-12-30", valor: Infinity } },
    ],
    [
      "an absurd value",
      { ...body, venta: { fecha: "2026-12-30", valor: 1e9 } },
    ],
    ["no date", { ...body, venta: { valor: 451.37 } }],
    [
      "an impossible date",
      { ...body, venta: { fecha: "2026-02-31", valor: 451.37 } },
    ],
    [
      "a buy rate above the sell rate",
      { ...body, compra: { fecha: "2026-12-30", valor: 460 } },
    ],
  ])("rejects %s", (_, value) => {
    expect(parseHaciendaRate(value)).toBeUndefined();
  });
});
