/**
 * @param {import('hast').Root | import('hast').Element} node
 */
function walk(node) {
  if (!node.children) return;
  for (const child of node.children) {
    if (child.type !== "element") continue;
    if (child.tagName === "img") {
      child.properties = child.properties || {};
      if (!child.properties.loading) child.properties.loading = "lazy";
      if (!child.properties.decoding) child.properties.decoding = "async";
      if (child.properties.width == null || child.properties.width === "") {
        child.properties.width = 1200;
      }
      if (child.properties.height == null || child.properties.height === "") {
        child.properties.height = 630;
      }
    }
    walk(child);
  }
}

export function rehypeLazyImages() {
  return (tree) => {
    walk(tree);
  };
}
