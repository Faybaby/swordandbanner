import { absoluteUrl, siteConfig, siteUrl } from "./config";
import type { GuideSection } from "./markdown";

export const calculatorTitle = "Troop Pay Calculator";

function json(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function organizationNode() {
  return {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: siteConfig.siteName,
    url: absoluteUrl("/"),
    description: `Unofficial fan-made publisher for ${siteConfig.gameName} guides and tools.`,
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/site-logo-192.png"),
      width: 192,
      height: 192,
    },
  };
}

export function websiteSchema(featured: Array<{ name: string; path: string }>): string {
  return json({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: absoluteUrl("/"),
        name: siteConfig.siteName,
        description: `${siteConfig.primaryKeyword} for ${siteConfig.gameName}.`,
        inLanguage: "en",
        publisher: { "@id": `${siteUrl}/#organization` },
        ...(siteConfig.isMixed && { about: { "@id": `${siteUrl}/#game` } }),
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${absoluteUrl("/search/")}?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      organizationNode(),
      ...(siteConfig.isMixed ? [
        {
          "@type": "VideoGame",
          "@id": `${siteUrl}/#game`,
          name: siteConfig.gameName,
          sameAs: siteConfig.steamUrl,
        },
        {
          "@type": "WebApplication",
          "@id": absoluteUrl("/#tool"),
          url: absoluteUrl("/#wage-planner"),
          name: calculatorTitle,
          isAccessibleForFree: true,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          featureList: ["By tier", "Map HUD"],
          inLanguage: "en",
          about: { "@id": `${siteUrl}/#game` },
          isPartOf: { "@id": `${siteUrl}/#website` },
          publisher: { "@id": `${siteUrl}/#organization` },
        },
      ] : []),
      {
        "@type": "ItemList",
        "@id": `${siteUrl}/#featured-guides`,
        name: `Featured ${siteConfig.gameName} guides`,
        itemListElement: featured.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: absoluteUrl(item.path),
          name: item.name,
        })),
      },
    ],
  });
}

export function toolHomeSchema(
  description: string,
  faqs: Array<{ q: string; a: string }>,
): string {
  return json({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${siteUrl}/#app`,
        name: siteConfig.siteName,
        url: absoluteUrl("/"),
        applicationCategory: "GameApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        description,
        publisher: { "@id": `${siteUrl}/#organization` },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${siteUrl}/#faq`,
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: { "@type": "Answer", text: faq.a },
        })),
      },
      organizationNode(),
    ],
  });
}

export function faqPageSchema(
  path: string,
  faqs: Array<{ q: string; a: string }>,
): string {
  return json({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        "@id": `${absoluteUrl(path)}#faq`,
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: { "@type": "Answer", text: faq.a },
        })),
      },
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "FAQ", path },
      ]),
    ],
  });
}

export function breadcrumbSchema(
  items: Array<{ name: string; path: string }>,
): Record<string, unknown> {
  return {
    "@type": "BreadcrumbList",
    "@id": `${absoluteUrl(items[items.length - 1]?.path || "/")}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function collectionPageSchema(options: {
  title: string;
  description: string;
  path: string;
  items: Array<{ name: string; path: string }>;
}): string {
  const pageUrl = absoluteUrl(options.path);
  return json({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#collection`,
        name: options.title,
        description: options.description,
        url: pageUrl,
        isPartOf: { "@id": `${siteUrl}/#website` },
        inLanguage: "en",
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl}#itemlist`,
        name: options.title,
        itemListElement: options.items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: absoluteUrl(item.path),
          name: item.name,
        })),
      },
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: options.title, path: options.path },
      ]),
    ],
  });
}

export function articleGraph(options: {
  title: string;
  description: string;
  path: string;
  datePublished?: string;
  dateModified: string;
  image: string;
  breadcrumbs: Array<{ name: string; path: string }>;
  steps: Array<GuideSection & { id?: string }>;
  faqs: GuideSection[];
}): string {
  const pageUrl = absoluteUrl(options.path);
  const graph: Record<string, unknown>[] = [
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: options.title,
      description: options.description,
      isPartOf: { "@id": `${siteUrl}/#website` },
      inLanguage: "en",
      primaryImageOfPage: absoluteUrl(options.image),
      datePublished: options.datePublished,
      dateModified: options.dateModified,
    },
    {
      "@type": "Article",
      "@id": `${pageUrl}#article`,
      headline: options.title,
      description: options.description,
      datePublished: options.datePublished,
      dateModified: options.dateModified,
      inLanguage: "en",
      mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
      image: [absoluteUrl(options.image)],
      author: { "@id": `${siteUrl}/#organization` },
      publisher: { "@id": `${siteUrl}/#organization` },
    },
    organizationNode(),
    breadcrumbSchema(options.breadcrumbs),
  ];

  if (options.steps.length) {
    graph.push({
      "@type": "HowTo",
      "@id": `${pageUrl}#howto`,
      name: options.title,
      description: options.description,
      step: options.steps.map((step, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        name: step.heading,
        text: step.text,
        url: step.id ? `${pageUrl}#${step.id}` : pageUrl,
      })),
    });
  }

  if (options.faqs.length) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: options.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.heading,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.text,
        },
      })),
    });
  }

  return json({ "@context": "https://schema.org", "@graph": graph });
}

export function pageSchema(options: {
  title: string;
  description: string;
  path: string;
}): string {
  return json({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${absoluteUrl(options.path)}#webpage`,
        name: options.title,
        description: options.description,
        url: absoluteUrl(options.path),
        isPartOf: { "@id": `${siteUrl}/#website` },
        inLanguage: "en",
      },
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: options.title, path: options.path },
      ]),
    ],
  });
}
