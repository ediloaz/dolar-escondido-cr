/**
 * Money as people in Costa Rica write it on a receipt: dot for thousands, comma for decimals, and decimals only when
 * there are any (`₡48.000`, `₡451,37`). `Intl` for `es-CR` groups with spaces, which reads less like a price.
 * Values are integers of a fixed scale, as `src/domain/exchange.ts` returns them.
 */

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** `formatScaled(4513700, 4)` → `451,37`; `formatScaled(4800000, 2)` → `48.000`. Trailing zeros beyond cents go. */
export function formatScaled(units: number, scale: number): string {
  const negative = units < 0;
  const digits = Math.abs(Math.round(units))
    .toString()
    .padStart(scale + 1, "0");
  const whole = digits.slice(0, digits.length - scale);
  let fraction = digits.slice(digits.length - scale);
  fraction = fraction.replace(/0+$/, "");
  if (fraction.length === 1) fraction += "0";
  return `${negative ? "−" : ""}${group(whole)}${fraction ? `,${fraction}` : ""}`;
}

/** `₡48.000`, `₡0,50`. */
export const colones = (cents: number) => `₡${formatScaled(cents, 2)}`;
/** `$100`, `$12,50`. */
export const dollars = (cents: number) => `$${formatScaled(cents, 2)}`;
/** A rate in ten-thousandths: `₡451,37`, `₡461,2345`. */
export const rateText = (units: number) => `₡${formatScaled(units, 4)}`;
/** Hundredths of a percentage point: `634` → `6,34%`. */
export const percentText = (hundredths: number) =>
  `${formatScaled(hundredths, 2)}%`;
