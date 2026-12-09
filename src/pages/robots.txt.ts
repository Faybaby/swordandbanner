import type { APIRoute } from "astro";
import { absoluteUrl, siteConfig } from "../lib/config";

export const GET: APIRoute = () => {
  if (!siteConfig.emitRobots) {
    return new Response("Not found", { status: 404 });
  }
  const body = `User-agent: *\nAllow: /\n\n# Do not block CSS/JS assets.\nSitemap: ${absoluteUrl("/sitemap.xml")}\n`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
