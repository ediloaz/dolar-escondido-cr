import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ReferenceResult } from "@/lib/hacienda";
import { ExchangeCalculator } from "./exchange-calculator";
import { shareText } from "./summary";

const rate = (sell: bigint) => ({
  sell,
  buy: sell - 51000n,
  date: "2026-12-30",
});

let respond: () => Promise<ReferenceResult>;
const referenceRateOnce = vi.fn(() => respond());
vi.mock("@/lib/hacienda", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/hacienda")>()),
  referenceRateOnce: () => referenceRateOnce(),
}));

beforeEach(() => {
  respond = () => Promise.resolve({ ok: true, rate: rate(4513700n) });
});

afterEach(() => {
  window.history.replaceState(null, "", "/");
  referenceRateOnce.mockClear();
});

async function open(hash = "") {
  window.history.replaceState(null, "", `/${hash}`);
  render(<ExchangeCalculator />);
  await act(async () => {});
}

const field = (name: RegExp) => screen.getByRole("textbox", { name });
const receipt = () =>
  screen.getByRole("article", { name: "Comparación de precios" });
const announced = () =>
  document.querySelector("[aria-live='polite']")?.textContent;

test("case 1: the example against Hacienda's ₡451,37 says to pay in dollars", async () => {
  await open();

  expect(screen.getByText("Ejemplo editable")).toBeDefined();
  expect(field(/Precio en dólares/)).toHaveProperty("value", "100");
  expect(field(/Precio en colones/)).toHaveProperty("value", "48000");
  expect(field(/Precio en dólares/).getAttribute("inputmode")).toBe("decimal");
  const text = receipt().textContent;
  expect(text).toContain("El comercio usa₡480por dólar");
  expect(text).toContain("₡28,63 escondidos en cada dólar");
  expect(text).toContain("₡45.137");
  expect(text).toContain("Te conviene pagar en dólares");
  expect(text).toContain(
    "Ahorrás ₡2.863: el precio en colones es 6,34% más caro.",
  );
  expect(text).toContain(
    "Si tu banco te cobra menos de ₡480 por dólar, te conviene pagar en dólares.",
  );
  expect(text).toContain(
    "Estimación con el tipo de cambio de venta de Hacienda del 30 de diciembre de 2026",
  );
  expect(screen.getByText(/Referencia de Hacienda: ₡451,37/)).toBeDefined();
  expect(announced()).toBe(
    "El comercio usa ₡480 por dólar. Te conviene pagar en dólares: ahorrás ₡2.863.",
  );
  expect(referenceRateOnce).toHaveBeenCalledTimes(1);
});

test("recalculates while typing, with either decimal separator, and never refetches", async () => {
  const user = userEvent.setup();
  await open();

  await user.clear(field(/Precio en dólares/));
  await user.type(field(/Precio en dólares/), "99,5");
  expect(receipt().textContent).toContain("₡482,41");
  await user.clear(field(/Precio en colones/));
  await user.type(field(/Precio en colones/), "44000.75");
  expect(receipt().textContent).toContain("Te conviene pagar en colones");
  expect(screen.queryByText("Ejemplo editable")).toBeNull();
  expect(referenceRateOnce).toHaveBeenCalledTimes(1);
});

test("rejects zero, negative and ambiguous prices", async () => {
  const user = userEvent.setup();
  await open();

  await user.clear(field(/Precio en dólares/));
  await user.type(field(/Precio en dólares/), "0");
  expect(screen.getByText("Tiene que ser mayor que cero.")).toBeDefined();
  await user.clear(field(/Precio en dólares/));
  await user.type(field(/Precio en dólares/), "-5");
  expect(screen.getByText("Tiene que ser mayor que cero.")).toBeDefined();
  await user.clear(field(/Precio en colones/));
  await user.type(field(/Precio en colones/), "48.000");
  expect(screen.getByText(/Escribilo sin separador de miles/)).toBeDefined();
  expect(screen.getByText("Faltan los precios")).toBeDefined();
});

test("clearing empties both prices and focuses the first one", async () => {
  const user = userEvent.setup();
  await open();

  await user.click(screen.getByRole("button", { name: "Limpiar" }));
  expect(field(/Precio en dólares/)).toHaveProperty("value", "");
  expect(field(/Precio en colones/)).toHaveProperty("value", "");
  expect(document.activeElement).toBe(field(/Precio en dólares/));
  expect(screen.getByText("Faltan los precios")).toBeDefined();
  expect(screen.getByRole("button", { name: "Limpiar" })).toHaveProperty(
    "disabled",
    true,
  );
});

test("case 3 with a manual rate, which the API answer never overwrites", async () => {
  const user = userEvent.setup();
  let resolve: (result: ReferenceResult) => void = () => {};
  respond = () => new Promise((done) => (resolve = done));
  await open();

  const toggle = screen.getByRole("button", {
    name: "Usar la tasa de mi banco o tarjeta",
  });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  await user.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  await user.type(field(/Tipo de cambio efectivo/), "490");
  await act(async () => resolve({ ok: true, rate: rate(4513700n) }));

  const text = receipt().textContent;
  expect(text).toContain("$100 × ₡490");
  expect(text).toContain("Te conviene pagar en colones");
  expect(text).toContain(
    "Ahorrás ₡1.000, un 2,04% de lo que costaría en dólares.",
  );
  expect(text).toContain("Calculado con la tasa que escribiste");
  expect(
    screen.getByText("Estás comparando con tu tasa en lugar de esta."),
  ).toBeDefined();

  await user.click(screen.getByRole("button", { name: "Quitar mi tasa" }));
  expect(receipt().textContent).toContain("$100 × ₡451,37");
});

test("case 2: a rate equal to the store's is a tie", async () => {
  const user = userEvent.setup();
  await open();

  await user.click(
    screen.getByRole("button", { name: "Usar la tasa de mi banco o tarjeta" }),
  );
  await user.type(field(/Tipo de cambio efectivo/), "480");
  expect(receipt().textContent).toContain("Da igual en qué moneda pagués");
  expect(receipt().textContent).toContain("Igual que la referencia");
  await user.clear(field(/Tipo de cambio efectivo/));
  await user.type(field(/Tipo de cambio efectivo/), "4,12345");
  expect(screen.getByText("Usá como máximo cuatro decimales.")).toBeDefined();
  expect(receipt().textContent).toContain("Corregí tu tipo de cambio");
});

test("with the API down it still shows the store's rate and offers a manual one", async () => {
  const user = userEvent.setup();
  respond = () => Promise.resolve({ ok: false, error: "rate-limited" });
  await open();

  expect(
    screen.getByText(/Hacienda está recibiendo demasiadas consultas/),
  ).toBeDefined();
  expect(receipt().textContent).toContain("El comercio usa₡480por dólar");
  expect(receipt().textContent).toContain(
    "falta un tipo de cambio de referencia",
  );
  expect(receipt().textContent).not.toContain("Te conviene");

  await user.click(
    screen.getAllByRole("button", { name: "Escribir la tasa de mi banco" })[0]!,
  );
  await act(async () => new Promise(requestAnimationFrame));
  expect(document.activeElement).toBe(field(/Tipo de cambio efectivo/));
});

test("flags a stale cached reference", async () => {
  respond = () =>
    Promise.resolve({ ok: true, rate: rate(4513700n), stale: "timeout" });
  await open();
  expect(screen.getByText(/Es la última referencia disponible/)).toBeDefined();
});

test("an invalid API answer shows no made-up rate", async () => {
  respond = () => Promise.resolve({ ok: false, error: "invalid" });
  await open();
  expect(screen.getByText(/no es un tipo de cambio válido/)).toBeDefined();
  expect(receipt().textContent).not.toContain("₡451");
});

test("restores a shared link with its rate, and can switch to today's", async () => {
  const user = userEvent.setup();
  await open("#usd=100&crc=48000&tc=490");

  expect(referenceRateOnce).not.toHaveBeenCalled();
  expect(screen.queryByText("Ejemplo editable")).toBeNull();
  expect(screen.getByText("Referencia compartida: ₡490")).toBeDefined();
  expect(receipt().textContent).toContain("Te conviene pagar en colones");
  expect(receipt().textContent).toContain(
    "Calculado con la referencia del enlace compartido",
  );

  await user.click(screen.getByRole("button", { name: "Usar la de hoy" }));
  await act(async () => {});
  expect(referenceRateOnce).toHaveBeenCalledTimes(1);
  expect(receipt().textContent).toContain("Te conviene pagar en dólares");
});

test("ignores a tampered link and opens the example", async () => {
  await open("#usd=-1&crc=abc&tc=1e9");
  expect(screen.getByText("Ejemplo editable")).toBeDefined();
  expect(field(/Precio en dólares/)).toHaveProperty("value", "100");
});

test("a link with decimals restores them as typed in es-CR", async () => {
  await open("#usd=12.5&crc=6000");
  expect(field(/Precio en dólares/)).toHaveProperty("value", "12,5");
  expect(receipt().textContent).toContain("₡480");
  expect(screen.getByText(/Referencia de Hacienda/)).toBeDefined();
});

test("shares a link that keeps both prices and the rate in use", async () => {
  await open();
  const whatsapp = screen.getByRole("link", { name: /WhatsApp/ });
  const message = decodeURIComponent(
    whatsapp.getAttribute("href")!.split("text=")[1]!,
  );
  expect(message).toContain("Precio: $100 o ₡48.000");
  expect(message).toContain("Cambio de referencia: ₡451,37");
  expect(message).toContain("Ahorro estimado: ₡2.863");
  expect(message).toMatch(/\/#usd=100&crc=48000&tc=451\.37$/);
});

test("the share message matches the brief", () => {
  expect(
    shareText({
      usd: 10000,
      crc: 4800000,
      source: "reference",
      rate: 4513700,
      url: "https://cambio.ediloaz.com",
      comparison: {
        impliedRate: 48000,
        payInColones: 4800000,
        payInDollars: 4513700,
        difference: 286300,
        percent: 634,
        perDollar: 2863,
        verdict: "usd",
      },
    }),
  ).toBe(
    "💵 El dólar escondido\n\nPrecio: $100 o ₡48.000\nCambio del comercio: ₡480\nCambio de referencia: ₡451,37\n\nPagar en dólares costaría ₡45.137.\n\nAhorro estimado: ₡2.863\n\n¡Descubrí en qué moneda te conviene pagar!\n\nhttps://cambio.ediloaz.com",
  );
});
