# El dólar escondido

A free tool that reveals the exchange rate a store applies when it quotes a price in both US dollars and Costa Rican
colones, compares it with the official rate and tells you which currency to pay in, and how much you save.

**Live site: https://cambio.ediloaz.com**

[![CI](https://github.com/ediloaz/dolar-escondido-cr/actions/workflows/ci.yml/badge.svg)](https://github.com/ediloaz/dolar-escondido-cr/actions/workflows/ci.yml)

<p>
  <img src="docs/screenshots/desktop-light.webp" alt="Desktop view: the two prices, the Hacienda reference and the receipt with the verdict" width="68%">
  <img src="docs/screenshots/mobile-light.webp" alt="Mobile view of the receipt: the store uses ₡480 per dollar, paying in dollars saves ₡2.863" width="28%">
</p>

## What it answers

Type the price in dollars and the price in colones. In under ten seconds you see:

- **The store's hidden rate**: colones ÷ dollars ("El comercio usa ₡480 por dólar").
- **How far it is from the reference**: the sell rate published by Costa Rica's Ministerio de Hacienda, or your own
  bank or card rate.
- **Which currency is cheaper** and **how much you save**, in colones and as a percentage.
- **The break-even rate**: if your bank charges less than the store's rate, pay in dollars.

## Features

- Recalculates while you type; comma or dot decimals and a numeric keyboard on phones.
- Official reference from the Hacienda API, fetched from the browser once, cached for 30 minutes, with timeout, `429`
  handling and a clearly flagged fallback. Without a rate the store's rate still shows and a manual rate is offered.
- "Usar la tasa de mi banco o tarjeta": your effective rate, fees included, always wins over the automatic one.
- Result laid out as a printed receipt with proportional bars and a highlighted verdict, in light and dark themes.
- Share by WhatsApp, Web Share or copy. Links keep both prices and the rate in the URL fragment
  (`#usd=100&crc=48000&tc=451.37`) and open as "Referencia compartida", with a button to switch to today's rate.
- Indexable content in the static HTML: how it works, implied exchange rate, buy vs sell rates, a worked example, FAQ
  with `FAQPage` and `WebApplication` structured data.
- No login, database, cookies or paid services. Amounts never leave the browser.

## Stack

Next.js (App Router, fully static export on Vercel), React, TypeScript strict, Tailwind CSS v4, Lucide icons, Vitest
and Testing Library. Fonts: Fraunces for figures and headings, Figtree for text, both self-hosted.

## Getting started

Requires Node.js 24 (see `.nvmrc`) and pnpm 10 (`corepack enable` installs the pinned version).

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000.

## Scripts

| Command              | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `pnpm dev`           | Start the development server                        |
| `pnpm build`         | Build for production (every route static)           |
| `pnpm start`         | Serve the production build                          |
| `pnpm lint`          | Run ESLint                                          |
| `pnpm format`        | Format every file with Prettier                     |
| `pnpm format:check`  | Check formatting without writing                    |
| `pnpm typecheck`     | Type-check without emitting                         |
| `pnpm test`          | Run the test suite once                             |
| `pnpm test:coverage` | Run the suite with coverage thresholds (as CI does) |

## Structure

```
src/domain/exchange.ts       Parsing, exact decimal arithmetic, comparison, rate priority, shared-link codec
src/domain/reference.ts      Validation of the Hacienda response
src/lib/hacienda.ts          Browser fetch with timeout, cache, stale fallback and one in-flight request
src/lib/money.ts             ₡48.000 / ₡451,37 formatting
src/components/exchange/     Calculator (client), receipt, share message and page copy
src/app/page.tsx             The page: metadata, tool, content and JSON-LD
```

## Key decisions

- **Exact money.** Prices are cents and rates ten-thousandths, as `bigint`. The dollar cost is rounded to the céntimo
  before the totals are compared, so `0.1 × 3` never becomes `0.30000000000000004`.
- **Ambiguity is refused.** `48.000` could be 48 or 48 000; instead of guessing, the field asks for the number without
  thousands separators.
- **Static site, no backend.** The Hacienda API sends `Access-Control-Allow-Origin: *`, so the rate is read from the
  browser and no Route Handler is needed. Only that fixed URL is requested, without cookies.
- **No made-up rates.** An invalid or failed response shows no reference; a cached one is used only if it is under
  three days old and is labelled as such.

More in [DEVELOPMENT.md](DEVELOPMENT.md).

## Data source

Exchange rate: [Ministerio de Hacienda de Costa Rica, economic indicators API](https://api.hacienda.go.cr/docs)
(`GET /indicadores/tc/dolar`). The result is an estimate: the real cost depends on the rate and fees of your bank or
card issuer.

## License

[MIT](LICENSE). Fonts under the SIL Open Font License 1.1 (see `src/styles/fonts/`).

Built from [Ediloaz Toolkit Template](https://github.com/ediloaz/ediloaz-toolkit-template).
