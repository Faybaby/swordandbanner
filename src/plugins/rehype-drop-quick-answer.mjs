// Remove the leading "> **Quick Answer:** ..." blockquote from article bodies,
// because the layout already renders it in the Quick Answer card.
function textOf(node) {
  if (node.type === "text") return node.value;
  return (node.children || []).map(textOf).join("");
}
function walk(node) {
  if (!node.children) return;
  const idx = node.children.findIndex((c) => c.type === "element");
  if (idx !== -1) {
    const first = node.children[idx];
    if (first.tagName === "blockquote" && /^\s*Quick Answer\s*:/i.test(textOf(first))) {
      node.children.splice(idx, 1);
      return;
    }
  }
  for (const c of node.children) walk(c);
}
export function rehypeDropQuickAnswer() {
  return (tree) => walk(tree);
}
