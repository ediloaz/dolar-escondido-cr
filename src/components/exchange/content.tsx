import { ArrowUpRight } from "lucide-react";
import type { RelatedLink } from "@/components/shared/related-links";
import { HACIENDA_DOCS_URL, HACIENDA_RATE_URL } from "@/lib/hacienda";
import type { Faq } from "@/seo/structured-data";

/** Copy of the page, shared by the visible heading and its structured data. */
export const EXCHANGE_PAGE = {
  eyebrow: "Calculadora de tipo de cambio · Costa Rica",
  title: "¿En qué moneda te conviene pagar?",
  description:
    "Descubrí el tipo de cambio que te aplica un comercio y compará cuánto pagarías en cada moneda.",
} as const;

export const EXCHANGE_FAQS: readonly Faq[] = [
  {
    question: "¿Es mejor pagar en dólares o en colones?",
    answer:
      "Depende del tipo de cambio que use el comercio y del que te cobre tu banco o tarjeta. Si el comercio convierte el precio a colones con un tipo de cambio más alto que el de tu banco, te conviene pagar en dólares; si lo convierte con uno más bajo, te conviene pagar en colones. La calculadora hace esa comparación con los dos precios.",
  },
  {
    question: "¿Cómo sé a cuánto me toman el dólar en un comercio?",
    answer:
      "Dividí el precio en colones entre el precio en dólares. Si algo cuesta $100 o ₡48.000, el comercio te toma el dólar a ₡48.000 ÷ 100 = ₡480. Ese es el tipo de cambio implícito del comercio.",
  },
  {
    question: "¿Me conviene pagar con tarjeta en dólares o en colones?",
    answer:
      "Si tu tarjeta es en colones y pagás en dólares, el banco convierte el cargo con su propio tipo de cambio y, a veces, una comisión. Escribí ese tipo de cambio efectivo en «Usar la tasa de mi banco o tarjeta» y la calculadora compara con él en lugar de la referencia de Hacienda.",
  },
  {
    question:
      "¿Qué diferencia hay entre el tipo de cambio de compra y el de venta?",
    answer:
      "El de compra es lo que te pagan por cada dólar que vendés; el de venta, lo que te cobran por cada dólar que comprás. La venta siempre es más alta. Para saber cuánto te cuesta pagar en dólares si tenés colones, se usa el de venta.",
  },
  {
    question: "¿De dónde sale el tipo de cambio de referencia?",
    answer:
      "Del servicio público de indicadores del Ministerio de Hacienda de Costa Rica, que publica el tipo de cambio de compra y de venta del dólar. Se consulta desde tu navegador al abrir la página, con la fecha de actualización a la vista.",
  },
  {
    question: "¿Se guardan o se envían los montos que escribo?",
    answer:
      "No. El cálculo se hace en tu navegador y a Hacienda solo se le pide el tipo de cambio del día. Si compartís un enlace, los precios y la tasa viajan en el propio enlace, después del símbolo #.",
  },
];

export const RELATED_TOOLS: readonly RelatedLink[] = [
  {
    href: "https://factura.ediloaz.com",
    label: "Factura XML CR",
    description:
      "Abrí el XML de la factura electrónica del comercio y leela como documento.",
  },
  {
    href: "https://consumo.ediloaz.com",
    label: "Consumo CR",
    description:
      "Calculá cuánto gastan tus electrodomésticos en luz y cuánto podés ahorrar en colones.",
  },
];

/** The explanations, readable without JavaScript. */
export function ExchangeInfo() {
  return (
    <>
      <h2>Cómo funciona la calculadora</h2>
      <p>
        Escribí el precio en dólares y el precio en colones que te ofrece el
        comercio. La calculadora divide uno entre otro para descubrir el tipo de
        cambio que está usando y lo compara con el tipo de cambio de venta del
        dólar que publica el Ministerio de Hacienda, o con la tasa de tu banco o
        tarjeta si la escribís. El resultado aparece mientras escribís, sin
        apretar ningún botón.
      </p>

      <h2>Qué es el tipo de cambio implícito</h2>
      <p>
        Es el tipo de cambio que un comercio aplica sin decirlo cuando pone un
        precio en dólares y otro en colones:{" "}
        <strong>precio en colones ÷ precio en dólares</strong>. Si es más alto
        que el que te cobra tu banco, en el precio en colones hay un recargo
        escondido; si es más bajo, pagar en colones te sale más barato.
      </p>

      <h2>Diferencia entre compra y venta del dólar</h2>
      <p>
        El tipo de cambio de <strong>compra</strong> es lo que te dan por cada
        dólar que vendés; el de <strong>venta</strong>, lo que te cuesta cada
        dólar que comprás. Para convertir dólares a colones en Costa Rica cuando
        vas a pagar con colones, lo justo es comparar con el de venta: es lo que
        te costaría conseguir esos dólares.
      </p>

      <h2>Ejemplo práctico</h2>
      <p>
        Unos audífonos cuestan $100 o ₡48.000. El comercio te toma el dólar a
        ₡480. Si el tipo de cambio de venta es ₡451,37, pagar en dólares te
        costaría $100 × ₡451,37 = ₡45.137. La diferencia es de ₡2.863, un 6,34%
        más si pagás en colones: te conviene pagar en dólares. Con cualquier
        tasa de tu banco menor que ₡480 por dólar, la conclusión es la misma.
      </p>

      <h2>La fuente oficial</h2>
      <p>
        El tipo de cambio de referencia viene del{" "}
        <a href={HACIENDA_DOCS_URL} rel="noopener noreferrer" target="_blank">
          servicio de indicadores económicos del Ministerio de Hacienda
          <ArrowUpRight aria-hidden className="ml-0.5 inline size-4" />
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </a>{" "}
        (<code>{new URL(HACIENDA_RATE_URL).pathname}</code>). Es una referencia:
        el costo real de pagar en dólares depende del tipo de cambio y de las
        comisiones que aplique tu banco o la entidad de tu tarjeta.
      </p>
    </>
  );
}
