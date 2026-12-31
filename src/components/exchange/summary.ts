import type { Comparison, RateSource } from "@/domain/exchange";
import { colones, dollars, rateText } from "@/lib/money";

export const SOURCE_LABEL: Record<RateSource, string> = {
  reference: "Cambio de referencia",
  shared: "Referencia compartida",
  manual: "Cambio de mi banco o tarjeta",
};

/** One sentence with the conclusion, for screen readers. */
export function conclusionSentence(comparison: Comparison): string {
  const amount = colones(Math.abs(comparison.difference));
  switch (comparison.verdict) {
    case "usd":
      return `Te conviene pagar en dólares: ahorrás ${amount}.`;
    case "crc":
      return `Te conviene pagar en colones: ahorrás ${amount}.`;
    case "tie":
      return "Da igual: cuesta lo mismo en dólares y en colones.";
  }
}

export interface ShareSummary {
  readonly usd: number;
  readonly crc: number;
  readonly comparison: Comparison;
  readonly source: RateSource;
  readonly rate: number;
  readonly url: string;
}

/** The message for WhatsApp and the clipboard. */
export function shareText({
  usd,
  crc,
  comparison,
  source,
  rate,
  url,
}: ShareSummary): string {
  const saving = colones(Math.abs(comparison.difference));
  const outcome =
    comparison.verdict === "usd"
      ? `Ahorro estimado: ${saving}`
      : comparison.verdict === "crc"
        ? `Pagar en colones ahorra ${saving}.`
        : "Cuesta lo mismo en ambas monedas.";
  return [
    "💵 El dólar escondido",
    "",
    `Precio: ${dollars(usd)} o ${colones(crc)}`,
    `Cambio del comercio: ${colones(comparison.impliedRate)}`,
    `${source === "manual" ? SOURCE_LABEL.manual : "Cambio de referencia"}: ${rateText(rate)}`,
    "",
    `Pagar en dólares costaría ${colones(comparison.payInDollars)}.`,
    "",
    outcome,
    "",
    "¡Descubrí en qué moneda te conviene pagar!",
    "",
    url,
  ].join("\n");
}
