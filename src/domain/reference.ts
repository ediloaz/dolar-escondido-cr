import { parseRate } from "./exchange";

/** The official dollar exchange rate of a day, in ten-thousandths of a colón. */
export interface ReferenceRate {
  /** Sell rate: what buying dollars with colones costs. The default reference. */
  readonly sell: bigint;
  readonly buy: bigint;
  /** Calendar day of the sell rate, `YYYY-MM-DD`. */
  readonly date: string;
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function readQuote(value: unknown) {
  if (!isRecord(value)) return undefined;
  const { valor, fecha } = value;
  if (typeof valor !== "number" || !Number.isFinite(valor)) return undefined;
  if (typeof fecha !== "string") return undefined;
  const day = DAY.exec(fecha);
  if (!day) return undefined;
  const [, year, month, date] = day;
  const parsed = new Date(`${year}-${month}-${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.getUTCDate() !== Number(date)) {
    return undefined;
  }
  const rate = parseRate(valor.toFixed(4));
  return rate.ok ? { units: rate.units, date: day[0] } : undefined;
}

/**
 * Validates the body of `GET https://api.hacienda.go.cr/indicadores/tc/dolar`:
 * `{ venta: { fecha, valor }, compra: { fecha, valor } }`. `undefined` for anything else, so no made-up rate is shown.
 */
export function parseHaciendaRate(body: unknown): ReferenceRate | undefined {
  if (!isRecord(body)) return undefined;
  const sell = readQuote(body.venta);
  const buy = readQuote(body.compra);
  if (!sell || !buy || buy.units > sell.units) return undefined;
  return { sell: sell.units, buy: buy.units, date: sell.date };
}
