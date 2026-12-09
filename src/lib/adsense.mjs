/**
 * AdSense switch.
 *
 * ADSENSE_PUB_ID (environment variable, or site.config.json "adsensePubId") holds the
 * publisher id, e.g. "ca-pub-1234567890123456".
 *
 * - Empty / invalid: every ad slot outputs only an HTML comment marker
 *   (`<!-- Ad Slot: <name> -->`). Nothing is rendered and no height is reserved,
 *   so the pages stay clean for AdSense review.
 * - Valid id: each slot renders an <ins class="adsbygoogle"> unit inside a wrapper
 *   with a fixed min-height (locks CLS), the AdSense loader script is added once in
 *   <head>, and dist/ads.txt is written.
 */

export const ADSENSE_CERT_AUTHORITY_ID = "f08c47fec0942fa0";

export function normalizePubId(raw) {
  const value = String(raw ?? "").trim();
  const match = value.match(/^(?:ca-)?(pub-\d{10,20})$/i);
  return match ? `ca-${match[1].toLowerCase()}` : "";
}

export function getAdsensePubId(siteConfig) {
  return normalizePubId(process.env.ADSENSE_PUB_ID || siteConfig?.adsensePubId || "");
}

/** Reserved heights (px) so enabling ads does not shift layout. */
export const AD_SLOT_MIN_HEIGHT = {
  "home-after-tool": { desktop: 280, mobile: 250 },
  "home-after-starter-guides": { desktop: 280, mobile: 250 },
  "article-after-hero-image": { desktop: 280, mobile: 250 },
  "article-after-faq": { desktop: 280, mobile: 250 },
  "article-sidebar-below-toc": { desktop: 250, mobile: 250 },
};

export function adSlotMarker(name) {
  return `<!-- Ad Slot: ${name} -->`;
}

export function adSlotHtml(name, pubId) {
  if (!pubId) return adSlotMarker(name);
  const h = AD_SLOT_MIN_HEIGHT[name] || { desktop: 280, mobile: 250 };
  const sidebar = name === "article-sidebar-below-toc";
  return [
    `<div class="ad-slot${sidebar ? " ad-slot-sidebar" : ""}" data-ad-slot="${name}" style="--ad-min-h:${h.desktop}px;--ad-min-h-mobile:${h.mobile}px">`,
    `<ins class="adsbygoogle" style="display:block" data-ad-client="${pubId}" data-ad-format="auto" data-full-width-responsive="true"></ins>`,
    `<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`,
    `</div>`,
  ].join("");
}

export function adsTxtLine(pubId) {
  return `google.com, ${pubId.replace(/^ca-/, "")}, DIRECT, ${ADSENSE_CERT_AUTHORITY_ID}`;
}
