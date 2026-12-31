/**
 * Identity of the site: the single source for metadata, footer, sitemap, robots, social images,
 * manifest and structured data. `pnpm run init:tool` rewrites the identity fields; edit the rest by hand.
 */

export interface FooterLink {
  readonly label: string;
  readonly href: string;
}

export interface SiteConfig {
  readonly name: string;
  readonly shortName: string;
  /** Kebab-case id, also the package name. */
  readonly slug: string;
  readonly description: string;
  /** Production origin: `https`, no trailing slash. */
  readonly url: string;
  /** BCP 47 tag, also the document language. */
  readonly locale: string;
  /** ISO 3166-1 alpha-2 code of the audience. */
  readonly country: string;
  readonly author: { readonly name: string; readonly url: string };
  readonly repositoryUrl: string;
  readonly seo: {
    readonly title: string;
    readonly description: string;
    /** Absolute path or URL of a fixed social image; the generated one is used when absent. */
    readonly ogImage?: string;
    /** Search engines index the site only when this is `true` and the build is a production deploy. */
    readonly indexing: boolean;
    readonly googleSiteVerification?: string;
  };
  readonly footerLinks: readonly FooterLink[];
  readonly features: {
    readonly themeToggle: boolean;
    readonly share: boolean;
  };
  readonly theme: {
    /** Mirrors `--primary` in `src/styles/theme.css`, for places that cannot read CSS (social images, manifest). */
    readonly primaryColor: string;
  };
}

export const siteConfig: SiteConfig = {
  name: "El dólar escondido",
  shortName: "El dólar escondido",
  slug: "dolar-escondido-cr",
  description:
    "Descubrí el tipo de cambio que te aplica un comercio y compará cuánto pagarías en cada moneda.",
  url: "https://cambio.ediloaz.com",
  locale: "es-CR",
  country: "CR",
  author: { name: "Edisson López", url: "https://ediloaz.com" },
  repositoryUrl: "https://github.com/ediloaz/dolar-escondido-cr",
  seo: {
    title: "¿Pagar en dólares o colones en Costa Rica? | El dólar escondido",
    description:
      "Descubrí a cuánto te toma el dólar un comercio en Costa Rica y si te conviene pagar en dólares o colones, con el tipo de cambio de Hacienda.",
    indexing: false,
  },
  footerLinks: [{ label: "Más herramientas", href: "https://ediloaz.com" }],
  features: { themeToggle: true, share: true },
  theme: { primaryColor: "#006b54" },
};

/** Host of the production URL, e.g. `tool.example.com`. */
export const siteDomain = new URL(siteConfig.url).host;

/** Primary language subtag of the locale, e.g. `es`. */
export const siteLanguage = new Intl.Locale(siteConfig.locale).language;

/** Absolute URL of a site path, e.g. `absoluteUrl("/about")`. */
export function absoluteUrl(path = "/"): string {
  return new URL(path, siteConfig.url).href;
}
