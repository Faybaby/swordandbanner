import type { APIRoute } from "astro";
import { absoluteUrl, siteConfig, siteUrl } from "../lib/config";
import { guidePublishedDate, guidePath, publishedGuides } from "../lib/guides";

export const GET: APIRoute = async () => {
  if (siteConfig.isTool) {
    return new Response("Not found", { status: 404 });
  }
  const guides = await publishedGuides();
  const items = guides
    .map((guide) => {
      const link = absoluteUrl(guidePath(guide));
      const date = guidePublishedDate(guide);
      return `<item>
<title><![CDATA[${guide.data.title}]]></title>
<link>${link}</link>
<guid>${link}</guid>
${date ? `<pubDate>${new Date(date).toUTCString()}</pubDate>` : ""}
<description><![CDATA[${guide.data.meta_description}]]></description>
</item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
<title><![CDATA[${siteConfig.siteName}]]></title>
<link>${absoluteUrl("/")}</link>
<description><![CDATA[${siteConfig.primaryKeyword} updates for ${siteConfig.gameName}]]></description>
<language>en-us</language>
${items}
</channel>
</rss>
`;
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
