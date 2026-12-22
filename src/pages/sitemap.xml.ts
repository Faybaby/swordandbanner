import type { APIRoute } from "astro";
import { absoluteUrl, siteConfig, sitePath } from "../lib/config";
import { categoriesWithGuides, guideDate, guidePath, publishedGuides } from "../lib/guides";

function urlEntry(pathname: string, lastmod?: string, images: string[] = []): string {
  const loc = absoluteUrl(pathname);
  const last = lastmod ? `<lastmod>${lastmod}</lastmod>` : "";
  const imageXml = images
    .map((image) => `<image:image><image:loc>${absoluteUrl(image)}</image:loc></image:image>`)
    .join("");
  return `<url><loc>${loc}</loc>${last}${imageXml}</url>`;
}

export const GET: APIRoute = async () => {
  const guides = await publishedGuides();
  const helperPages =
    siteConfig.isTool && siteConfig.monetization !== "Affiliate"
      ? ["/help/presets/", "/help/troubleshooting/", "/help/patch-notes/", "/help/faq/"].map((pathname) =>
          urlEntry(pathname),
        )
      : [];
  const legal =
    siteConfig.emitLegalPages
      ? [urlEntry("/about/",siteConfig.lastSiteAuditDate), urlEntry("/privacy/",siteConfig.lastSiteAuditDate), urlEntry("/terms/",siteConfig.lastSiteAuditDate), urlEntry("/contact/")]
      : [];
  // Exclude search and 404 (noindex)
  // /read/ is a continuous-reading duplicate of all guides: noindex, excluded from sitemap
  const reading: string[] = [];
  const urls = [
    urlEntry("/", siteConfig.lastSiteAuditDate, [
      "/images/hero-keyart.jpg",
      ...(siteConfig.isMixed ? ["/images/hero-battlefield.jpg"] : []),
    ]),
    ...legal,
    ...(siteConfig.isMixed ? [urlEntry("/wiki/", siteConfig.lastSiteAuditDate), urlEntry("/faq/", siteConfig.lastSiteAuditDate)] : []),
    ...helperPages,
    ...reading,
    ...(siteConfig.isTool ? [] : [urlEntry(sitePath("/guides/"),siteConfig.lastSiteAuditDate)]),
    ...categoriesWithGuides(guides).map(({ category }) => urlEntry(sitePath(`/category/${category.slug}/`),siteConfig.lastSiteAuditDate)),
    ...guides.map((guide) =>
      urlEntry(guidePath(guide), guideDate(guide), [guide.data.featured_image || "/images/hero-keyart.jpg"]),
    ),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
