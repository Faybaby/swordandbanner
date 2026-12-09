import { adSlotHtml } from "../lib/adsense.mjs";

function textOf(node) {
  if (!node) return "";
  if (node.type === "text") return node.value;
  return (node.children || []).map(textOf).join("");
}

/**
 * Article body ad slot: one marker right before the in-body "Related Guides" H2,
 * i.e. after the FAQ section ends. Only top-level H2s are considered.
 */
export function rehypeAdSlots(options = {}) {
  const pubId = options.pubId || "";
  return (tree) => {
    if (!tree.children) return;
    const at = tree.children.findIndex(
      (node) =>
        node.type === "element" &&
        node.tagName === "h2" &&
        /^related guides$/i.test(textOf(node).trim()),
    );
    if (at < 0) return;
    tree.children.splice(at, 0, { type: "raw", value: adSlotHtml("article-after-faq", pubId) });
  };
}
