"use client";

import {
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  Eraser,
  Landmark,
  Link2,
  LoaderCircle,
  MessageCircle,
  RefreshCw,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ToolLayout } from "@/components/layout/tool-layout";
import { CopyButton } from "@/components/shared/copy-button";
import { ShareButton } from "@/components/shared/share-button";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { EmptyState } from "@/components/ui/empty-state";
import { NumberInput } from "@/components/ui/number-input";
import { siteConfig } from "@/config/site";
import type { AmountError, AmountResult } from "@/domain/exchange";
import {
  chooseRate,
  compareCurrencies,
  impliedRate,
  parsePrice,
  parseRate,
  parseShared,
  PRICE_SCALE,
  serializeShared,
  unitsToDecimal,
} from "@/domain/exchange";
import { formatDate } from "@/lib/format";
import type { ReferenceFailure, ReferenceResult } from "@/lib/hacienda";
import { HACIENDA_DOCS_URL, referenceRateOnce } from "@/lib/hacienda";
import { colones, rateText } from "@/lib/money";
import { shareableUrl, whatsappUrl } from "@/lib/share";
import { EXCHANGE_PAGE } from "./content";
import { Receipt } from "./receipt";
import { conclusionSentence, SOURCE_LABEL, shareText } from "./summary";

/** What is on screen: the inputs keep the text as typed. */
interface Draft {
  readonly usd: string;
  readonly crc: string;
  readonly manual: string;
  readonly manualOpen: boolean;
  /** `false` once the person swaps the rate of a shared link for today's. */
  readonly keepShared: boolean;
}

const EXAMPLE: Draft = {
  usd: "100",
  crc: "48000",
  manual: "",
  manualOpen: false,
  keepShared: true,
};

const PRICE_ERRORS: Record<AmountError, string> = {
  empty: "Escribí el precio.",
  invalid: "Usá solo cifras, con coma o punto para los céntimos.",
  ambiguous: "¿Miles o decimales? Escribilo sin separador de miles: 48000.",
  "too-many-decimals": "Usá como máximo dos decimales.",
  "not-positive": "Tiene que ser mayor que cero.",
  "too-large": "Usá un monto menor a mil millones.",
};

const RATE_ERRORS: Record<AmountError, string> = {
  ...PRICE_ERRORS,
  empty: "Escribí el tipo de cambio.",
  ambiguous: "Usá un solo separador, para los decimales: 461,25.",
  "too-many-decimals": "Usá como máximo cuatro decimales.",
  "too-large": "Usá un tipo de cambio menor a ₡10.000 por dólar.",
};

const FAILURES: Record<ReferenceFailure, string> = {
  timeout: "Hacienda tardó demasiado en responder.",
  "rate-limited": "Hacienda está recibiendo demasiadas consultas.",
  http: "El servicio de Hacienda no está disponible.",
  network: "No hay conexión con el servicio de Hacienda.",
  invalid: "Hacienda respondió algo que no es un tipo de cambio válido.",
};

/** `null` while the reference is loading. */
const VERDICT_SHORT = {
  usd: "conviene en dólares",
  crc: "conviene en colones",
  tie: "da igual",
} as const;

type ReferenceState = ReferenceResult | null;

const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const readHash = () => window.location.hash;
const readOrigin = () => window.location.origin;
/** The prerender shows the example; the client reads the fragment once hydrated. */
const noHash = () => "";
const productionOrigin = () => siteConfig.url;

/** The draft a link opens with, and the rate it carries. */
function fromFragment(hash: string) {
  const shared = parseShared(hash);
  if (!shared) return { draft: EXAMPLE, example: true, sharedRate: undefined };
  const text = (units: bigint) => unitsToDecimal(units, PRICE_SCALE, ",");
  return {
    draft: { ...EXAMPLE, usd: text(shared.usd), crc: text(shared.crc) },
    example: false,
    sharedRate: shared.rate,
  };
}

/** An empty field is not an error yet: it only keeps the result from showing. */
const fieldError = (
  result: AmountResult,
  text: string,
  messages: typeof PRICE_ERRORS,
) => (result.ok || text.trim() === "" ? undefined : messages[result.error]);

function ReferenceStatus({
  reference,
  source,
  sharedRate,
  onUseToday,
  onEnterRate,
}: {
  reference: ReferenceState;
  source: string | undefined;
  sharedRate: bigint | undefined;
  onUseToday: () => void;
  onEnterRate: () => void;
}) {
  const row = "flex items-start gap-3 text-sm";
  const icon = "mt-0.5 size-5 shrink-0";

  if (sharedRate !== undefined) {
    return (
      <div className={row}>
        <Link2 aria-hidden className={cx(icon, "text-primary-ink")} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">
            {SOURCE_LABEL.shared}: {rateText(Number(sharedRate))}
          </p>
          <p className="text-ink-muted">
            {source === "manual"
              ? "Estás comparando con tu tasa en lugar de esta."
              : "Es la tasa que usó quien te pasó el enlace."}
          </p>
          <Button
            variant="ghost"
            className="mt-1 -ml-3 text-left whitespace-normal!"
            onClick={onUseToday}
          >
            <RefreshCw aria-hidden />
            Usar la de hoy
          </Button>
        </div>
      </div>
    );
  }
  if (reference === null) {
    return (
      <p className={cx(row, "text-ink-muted")}>
        <LoaderCircle
          aria-hidden
          className={cx(icon, "animate-spin motion-reduce:animate-none")}
        />
        Consultando el tipo de cambio de Hacienda…
      </p>
    );
  }
  if (!reference.ok) {
    return (
      <div className={row}>
        <TriangleAlert aria-hidden className={cx(icon, "text-accent-ink")} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">
            No pudimos obtener el tipo de cambio de referencia.
          </p>
          <p className="text-ink-muted">
            {FAILURES[reference.error]} Igual podés ver a cuánto te toman el
            dólar y comparar con la tasa de tu banco.
          </p>
          <Button
            variant="ghost"
            className="mt-1 -ml-3 text-left whitespace-normal!"
            onClick={onEnterRate}
          >
            Escribir la tasa de mi banco
          </Button>
        </div>
      </div>
    );
  }
  const { rate, stale } = reference;
  return (
    <div className={row}>
      <Landmark aria-hidden className={cx(icon, "text-primary-ink")} />
      <div className="min-w-0 flex-1">
        <p className="text-ink">
          <span className="font-semibold">
            Referencia de Hacienda: {rateText(Number(rate.sell))}
          </span>{" "}
          <span className="text-ink-muted">
            (venta; compra {rateText(Number(rate.buy))})
          </span>
        </p>
        <p className="text-ink-muted">
          Actualizada el {formatDate(rate.date)} ·{" "}
          <a
            href={HACIENDA_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary-ink underline underline-offset-2"
          >
            Fuente oficial
            <ArrowUpRight aria-hidden className="ml-0.5 inline size-3.5" />
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        </p>
        {stale ? (
          <p className="mt-1 text-accent-ink">
            {FAILURES[stale]} Es la última referencia disponible.
          </p>
        ) : null}
        {source === "manual" ? (
          <p className="mt-1 text-ink-muted">
            Estás comparando con tu tasa en lugar de esta.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export interface ExchangeCalculatorProps {
  /** Static content rendered on the server and passed through. */
  info?: ReactNode;
  faq?: ReactNode;
  related?: ReactNode;
}

/**
 * The tool: two prices, the official reference from Hacienda (fetched once, cached) or the person's own rate, and the
 * receipt with the verdict. Shared links carry prices and rate in the fragment, which never reaches any server.
 */
export function ExchangeCalculator({
  info,
  faq,
  related,
}: ExchangeCalculatorProps) {
  const hash = useSyncExternalStore(subscribeToHash, readHash, noHash);
  const origin = useSyncExternalStore(
    subscribeToHash,
    readOrigin,
    productionOrigin,
  );
  const opened = fromFragment(hash);
  // Edits belong to the fragment they started from: opening another link starts over.
  const [edited, setEdited] = useState<{ hash: string; draft: Draft } | null>(
    null,
  );
  const draft = edited?.hash === hash ? edited.draft : opened.draft;
  const isExample = opened.example && edited?.hash !== hash;
  const sharedRate = draft.keepShared ? opened.sharedRate : undefined;

  const [reference, setReference] = useState<ReferenceState>(null);
  const needsReference = sharedRate === undefined;
  useEffect(() => {
    if (!needsReference) return;
    let live = true;
    void referenceRateOnce().then((result) => {
      if (live) setReference(result);
    });
    return () => {
      live = false;
    };
  }, [needsReference]);

  const usdRef = useRef<HTMLInputElement>(null);
  const manualRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  const update = (change: Partial<Draft>) =>
    setEdited({ hash, draft: { ...draft, ...change } });

  const usd = parsePrice(draft.usd);
  const crc = parsePrice(draft.crc);
  const manual = parseRate(draft.manual);
  const manualTyped = draft.manual.trim() !== "";

  const choice = chooseRate({
    manual: manual.ok ? manual.units : undefined,
    shared: sharedRate,
    reference: reference?.ok ? reference.rate.sell : undefined,
  });

  const openManual = () => {
    update({ manualOpen: true });
    requestAnimationFrame(() => manualRef.current?.focus());
  };

  let results: ReactNode;
  let glance: ReactNode = null;
  let announcement = "";
  if (!usd.ok || !crc.ok) {
    results = (
      <EmptyState
        title="Faltan los precios"
        description="Escribí el precio en dólares y el precio en colones para descubrir el tipo de cambio."
      />
    );
  } else {
    const prices = { usd: usd.units, crc: crc.units };
    const implied = impliedRate(prices);
    if (!implied.ok) {
      announcement = "Estos precios no forman un tipo de cambio razonable.";
      results = (
        <Alert tone="warning" title="Revisá los precios">
          {announcement} Verificá que cada uno esté en su moneda.
        </Alert>
      );
    } else {
      const rate = manualTyped && !manual.ok ? undefined : choice;
      const compared = rate ? compareCurrencies(prices, rate.units) : undefined;
      const comparison = compared?.ok ? compared.value : undefined;
      const usdCents = Number(usd.units);
      const crcCents = Number(crc.units);

      glance = (
        <a
          href="#resultado"
          className="flex min-h-control items-center justify-between gap-3 rounded-lg bg-primary-soft px-4 py-2 text-sm text-ink transition-colors hover:bg-primary-soft/70 lg:hidden"
        >
          <span>
            El comercio usa{" "}
            <strong className="font-semibold tabular-nums">
              {colones(implied.hundredths)}
            </strong>{" "}
            por dólar
            {comparison ? (
              <strong className="font-semibold text-primary-ink">
                {" · "}
                {VERDICT_SHORT[comparison.verdict]}
              </strong>
            ) : null}
          </span>
          <ArrowDown aria-hidden className="size-4 shrink-0 text-primary-ink" />
        </a>
      );
      announcement = `El comercio usa ${colones(implied.hundredths)} por dólar.${
        comparison ? ` ${conclusionSentence(comparison)}` : ""
      }`;

      const url = `${shareableUrl(origin, "/")}#${serializeShared({
        usd: usd.units,
        crc: crc.units,
        rate: rate?.units,
      })}`;
      const message =
        comparison && rate
          ? shareText({
              usd: usdCents,
              crc: crcCents,
              comparison,
              source: rate.source,
              rate: Number(rate.units),
              url,
            })
          : `${announcement}\n\n${url}`;

      const date = reference?.ok ? reference.rate.date : undefined;
      const note =
        rate?.source === "manual"
          ? "Calculado con la tasa que escribiste. El costo real depende del tipo de cambio y las comisiones que aplique tu banco o tarjeta."
          : rate?.source === "shared"
            ? "Calculado con la referencia del enlace compartido. El costo real depende del tipo de cambio y las comisiones de tu banco o tarjeta."
            : `Estimación con el tipo de cambio de venta de Hacienda${
                date ? ` del ${formatDate(date)}` : ""
              }. El costo real depende del tipo de cambio y las comisiones de tu banco o tarjeta.`;

      results = (
        <Receipt
          usd={usdCents}
          crc={crcCents}
          impliedRate={implied.hundredths}
          rate={
            rate
              ? { source: rate.source, units: Number(rate.units) }
              : undefined
          }
          comparison={comparison}
          note={note}
          pending={
            reference === null && !manualTyped ? (
              <div aria-hidden className="space-y-4">
                <div className="h-6 animate-pulse rounded-md bg-sunken motion-reduce:animate-none" />
                <div className="h-6 w-4/5 animate-pulse rounded-md bg-sunken motion-reduce:animate-none" />
              </div>
            ) : (
              <div className="rounded-lg bg-sunken p-4 text-sm text-ink">
                <p>
                  {manualTyped
                    ? "Corregí tu tipo de cambio para comparar las dos monedas."
                    : "Para comparar las dos monedas falta un tipo de cambio de referencia."}
                </p>
                {manualTyped ? null : (
                  <Button
                    variant="secondary"
                    className="mt-3"
                    onClick={openManual}
                  >
                    Escribir la tasa de mi banco
                  </Button>
                )}
              </div>
            )
          }
          actions={
            <>
              <CopyButton
                text={message}
                label="Copiar resultado"
                copiedMessage="Resultado copiado."
              />
              {siteConfig.features.share ? (
                <>
                  <ShareButton
                    label="Compartir enlace"
                    data={{
                      title: EXCHANGE_PAGE.title,
                      text: message.replace(url, "").trim(),
                      url,
                    }}
                  />
                  <a
                    href={whatsappUrl(message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses({ variant: "secondary" })}
                  >
                    <MessageCircle aria-hidden />
                    WhatsApp
                    <span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                </>
              ) : null}
            </>
          }
        />
      );
    }
  }

  const empty = draft.usd === "" && draft.crc === "";

  return (
    <ToolLayout
      eyebrow={EXCHANGE_PAGE.eyebrow}
      title={EXCHANGE_PAGE.title}
      description={EXCHANGE_PAGE.description}
      resultsTitle="Tu comparación"
      resultsClassName="pt-4 lg:pt-0"
      tool={
        <form
          aria-label="Precios del comercio"
          className="space-y-6"
          onSubmit={(event) => event.preventDefault()}
        >
          <div className="flex min-h-control flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {isExample ? (
              <p className="inline-flex items-center gap-1.5 rounded-pill bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-ink">
                <Sparkles aria-hidden className="size-4" />
                Ejemplo editable
              </p>
            ) : (
              <p className="font-display text-lg font-semibold text-ink">
                Precios del comercio
              </p>
            )}
            <Button
              variant="ghost"
              className="-mr-3"
              disabled={empty}
              onClick={() => {
                update({ usd: "", crc: "" });
                usdRef.current?.focus();
              }}
            >
              <Eraser aria-hidden />
              Limpiar
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-5">
            <NumberInput
              ref={usdRef}
              label="Precio en dólares (USD)"
              prefix="$"
              placeholder="0"
              value={draft.usd}
              onValueChange={(text) => update({ usd: text })}
              error={fieldError(usd, draft.usd, PRICE_ERRORS)}
              style={{ height: "3.5rem", fontSize: "1.375rem" }}
            />
            <NumberInput
              label="Precio en colones (CRC)"
              prefix="₡"
              placeholder="0"
              value={draft.crc}
              onValueChange={(text) => update({ crc: text })}
              error={fieldError(crc, draft.crc, PRICE_ERRORS)}
              style={{ height: "3.5rem", fontSize: "1.375rem" }}
            />
          </div>
          {glance}

          <div className="border-t border-line pt-5">
            <ReferenceStatus
              reference={reference}
              source={choice?.source}
              sharedRate={sharedRate}
              onUseToday={() => update({ keepShared: false })}
              onEnterRate={openManual}
            />
          </div>

          <div className="border-t border-line pt-3">
            <Button
              variant="ghost"
              className="-ml-3 text-left whitespace-normal!"
              aria-expanded={draft.manualOpen}
              aria-controls={panelId}
              onClick={() => update({ manualOpen: !draft.manualOpen })}
            >
              <ChevronDown
                aria-hidden
                className={cx(
                  "transition-transform duration-(--motion-base)",
                  draft.manualOpen && "rotate-180",
                )}
              />
              Usar la tasa de mi banco o tarjeta
            </Button>
            <div
              id={panelId}
              hidden={!draft.manualOpen}
              className="mt-3 space-y-3"
            >
              <NumberInput
                ref={manualRef}
                label="Tipo de cambio efectivo"
                hint="Los colones que te cobra tu banco o tarjeta por cada dólar, con las comisiones incluidas."
                prefix="₡"
                suffix="por $1"
                step={0.5}
                placeholder="Por ejemplo, 461,25"
                value={draft.manual}
                onValueChange={(text) => update({ manual: text })}
                error={fieldError(manual, draft.manual, RATE_ERRORS)}
                className="max-w-sm"
              />
              {manual.ok ? (
                <p className="text-sm text-primary-ink">
                  Usando tu tasa en lugar de la referencia.{" "}
                  <button
                    type="button"
                    className="inline-flex min-h-control items-center font-semibold underline underline-offset-2"
                    onClick={() => update({ manual: "" })}
                  >
                    Quitar mi tasa
                  </button>
                </p>
              ) : null}
            </div>
          </div>
        </form>
      }
      results={
        <>
          {results}
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>
        </>
      }
      info={info}
      faq={faq}
      related={related}
      relatedTitle="Otras herramientas"
    />
  );
}
