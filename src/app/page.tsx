import {
  EXCHANGE_FAQS,
  EXCHANGE_PAGE,
  ExchangeInfo,
  RELATED_TOOLS,
} from "@/components/exchange/content";
import { ExchangeCalculator } from "@/components/exchange/exchange-calculator";
import { FaqList } from "@/components/shared/faq-list";
import { JsonLd } from "@/components/shared/json-ld";
import { RelatedLinks } from "@/components/shared/related-links";
import { siteConfig } from "@/config/site";
import { buildMetadata } from "@/seo/metadata";
import { webApplicationNode, websiteNode } from "@/seo/structured-data";

export const metadata = buildMetadata({
  title: siteConfig.seo.title,
  description: siteConfig.seo.description,
  path: "/",
});

export default function Home() {
  return (
    <>
      <ExchangeCalculator
        info={<ExchangeInfo />}
        faq={<FaqList faqs={EXCHANGE_FAQS} />}
        related={<RelatedLinks links={RELATED_TOOLS} />}
      />
      <JsonLd
        nodes={[
          websiteNode(),
          webApplicationNode({
            path: "/",
            name: siteConfig.name,
            description: EXCHANGE_PAGE.description,
            category: "FinanceApplication",
            priceCurrency: "CRC",
          }),
        ]}
      />
    </>
  );
}
