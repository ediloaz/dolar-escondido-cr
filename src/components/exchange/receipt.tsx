import { BadgeCheck, ReceiptText, Scale } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import type { Comparison, RateSource } from "@/domain/exchange";
import {
  colones,
  dollars,
  formatScaled,
  percentText,
  rateText,
} from "@/lib/money";

export interface ReceiptRate {
  readonly source: RateSource;
  /** Ten-thousandths of a colón. */
  readonly units: number;
}

export interface ReceiptProps {
  /** Cents of a dollar. */
  readonly usd: number;
  /** Céntimos. */
  readonly crc: number;
  /** C ÷ U in hundredths of a colón. */
  readonly impliedRate: number;
  readonly rate?: ReceiptRate;
  readonly comparison?: Comparison;
  /** Shown instead of the comparison while there is no rate to compare with. */
  readonly pending?: ReactNode;
  readonly actions?: ReactNode;
  /** The fine print under the receipt. */
  readonly note: ReactNode;
}

const Rule = () => (
  <hr className="my-5 border-0 border-t border-dashed border-line-strong/60" />
);

/** `₡480,50` with the symbol and the céntimos set smaller, as on a price tag. */
function Figure({ hundredths }: { hundredths: number }) {
  const [whole, cents] = formatScaled(hundredths, 2).split(",");
  return (
    <span
      key={hundredths}
      className="receipt-figure inline-flex items-start font-display font-semibold tracking-tight text-ink tabular-nums"
    >
      <span className="mt-[0.2em] mr-1 font-sans text-[0.42em] font-medium text-ink-muted">
        ₡
      </span>
      <span className="text-[1em] leading-none">{whole}</span>
      {cents ? (
        <span className="mt-[0.12em] text-[0.42em] leading-none">,{cents}</span>
      ) : null}
    </span>
  );
}

function HiddenMarkup({ perDollar }: { perDollar: number }) {
  const amount = colones(Math.abs(perDollar));
  const [text, tone] =
    perDollar > 0
      ? [`${amount} escondidos en cada dólar`, "bg-accent-soft text-accent-ink"]
      : perDollar < 0
        ? [
            `${amount} a tu favor en cada dólar`,
            "bg-primary-soft text-primary-ink",
          ]
        : ["Igual que la referencia", "bg-sunken text-ink-muted"];
  return (
    <p
      className={cx(
        "mt-4 inline-flex rounded-pill px-3 py-1 text-sm font-semibold tabular-nums",
        tone,
      )}
    >
      {text}
    </p>
  );
}

interface LineProps {
  readonly label: string;
  readonly note: string;
  readonly amount: number;
  readonly share: number;
  readonly best: boolean;
  readonly worst: boolean;
}

/** A receipt line with a dotted leader and a bar proportional to its cost. */
function Line({ label, note, amount, share, best, worst }: LineProps) {
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="font-medium text-ink">{label}</span>
        <span
          aria-hidden
          className="min-w-4 flex-1 border-b-2 border-dotted border-line-strong/40"
        />
        <span className="font-display text-xl font-semibold text-ink tabular-nums sm:text-2xl">
          <span className="mr-0.5 font-sans text-[0.75em] font-medium text-ink-muted">
            ₡
          </span>
          {formatScaled(amount, 2)}
        </span>
      </div>
      <p className="mt-0.5 flex justify-between gap-3 font-mono text-xs text-ink-muted">
        <span>{note}</span>
        {best ? (
          <span className="font-sans font-semibold text-primary-ink">
            Más barato
          </span>
        ) : null}
      </p>
      <div
        aria-hidden
        className="mt-2 h-2 overflow-hidden rounded-pill bg-sunken"
      >
        <span
          className={cx(
            "block h-full rounded-pill transition-[width] duration-(--motion-base)",
            worst ? "bg-accent" : "bg-primary",
          )}
          style={{ width: `${Math.max(share * 100, 2)}%` }}
        />
      </div>
    </div>
  );
}

function Conclusion({ comparison }: { comparison: Comparison }) {
  const saving = colones(Math.abs(comparison.difference));
  const percent = percentText(Math.abs(comparison.percent));
  if (comparison.verdict === "tie") {
    return (
      <div className="flex gap-3 rounded-lg bg-sunken p-4 text-ink">
        <Scale
          aria-hidden
          className="mt-0.5 size-6 shrink-0 text-primary-ink"
        />
        <div>
          <p className="font-display text-xl font-semibold">
            Da igual en qué moneda pagués
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Las dos opciones cuestan {colones(comparison.payInColones)}.
          </p>
        </div>
      </div>
    );
  }
  const inDollars = comparison.verdict === "usd";
  return (
    <div className="flex gap-3 rounded-lg bg-primary p-4 text-on-primary shadow-sm">
      <BadgeCheck aria-hidden className="mt-0.5 size-6 shrink-0" />
      <div>
        <p className="font-display text-xl font-semibold sm:text-2xl">
          Te conviene pagar en {inDollars ? "dólares" : "colones"}
        </p>
        <p className="mt-1 text-sm opacity-90">
          Ahorrás{" "}
          <strong className="font-semibold tabular-nums">{saving}</strong>
          {inDollars
            ? `: el precio en colones es ${percent} más caro.`
            : `, un ${percent} de lo que costaría en dólares.`}
        </p>
      </div>
    </div>
  );
}

/** The result, laid out as a printed receipt: the store's rate, both costs in colones and the verdict. */
export function Receipt({
  usd,
  crc,
  impliedRate,
  rate,
  comparison,
  pending,
  actions,
  note,
}: ReceiptProps) {
  const max = comparison
    ? Math.max(comparison.payInColones, comparison.payInDollars)
    : 1;
  return (
    <div id="resultado" className="receipt-shadow scroll-mt-6">
      <article
        aria-label="Comparación de precios"
        className="receipt bg-surface px-5 pt-5 pb-9 sm:px-7 sm:pt-6"
      >
        <div className="flex items-center justify-between gap-3 font-mono text-[0.6875rem] tracking-[0.16em] text-ink-muted uppercase">
          <span className="flex items-center gap-1.5">
            <ReceiptText aria-hidden className="size-4" />
            {dollars(usd)} o {colones(crc)}
          </span>
          <span>
            {rate?.source === "reference" ? "Estimación" : "Comparación"}
          </span>
        </div>
        <Rule />

        <p className="text-ink-muted">
          <span className="block text-sm font-medium">El comercio usa</span>
          <span className="mb-1 block text-6xl leading-[0.9] sm:text-7xl">
            <Figure hundredths={impliedRate} />
          </span>
          <span className="block text-sm font-medium">por dólar</span>
        </p>
        {comparison ? <HiddenMarkup perDollar={comparison.perDollar} /> : null}

        <Rule />
        {comparison && rate ? (
          <>
            <div className="space-y-5">
              <Line
                label="Pagar en colones"
                note="Precio del comercio"
                amount={comparison.payInColones}
                share={comparison.payInColones / max}
                best={comparison.verdict === "crc"}
                worst={comparison.verdict === "usd"}
              />
              <Line
                label="Pagar en dólares"
                note={`${dollars(usd)} × ${rateText(rate.units)}`}
                amount={comparison.payInDollars}
                share={comparison.payInDollars / max}
                best={comparison.verdict === "usd"}
                worst={comparison.verdict === "crc"}
              />
            </div>
            <div className="mt-6">
              <Conclusion comparison={comparison} />
            </div>
          </>
        ) : (
          pending
        )}

        <p className="mt-5 text-sm text-ink">
          Si tu banco te cobra menos de{" "}
          <strong className="font-semibold tabular-nums">
            {colones(impliedRate)}
          </strong>{" "}
          por dólar, te conviene pagar en dólares.
        </p>

        {actions ? (
          <div className="mt-5 flex flex-wrap gap-2">{actions}</div>
        ) : null}
        <Rule />
        <p className="font-mono text-xs leading-relaxed text-ink-muted">
          {note}
        </p>
      </article>
    </div>
  );
}
