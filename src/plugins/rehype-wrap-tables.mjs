/**
 * @param {import('hast').Root | import('hast').Element} node
 */
function walk(node) {
  if (!node.children) return;
  node.children = node.children.map((child) => {
    if (child.type !== "element") return child;
    walk(child);
    if (child.tagName !== "table") return child;
    return {
      type: "element",
      tagName: "div",
      properties: { className: ["overflow-x-auto"] },
      children: [child],
    };
  });
}

export function rehypeWrapTables() {
  return (tree) => {
    walk(tree);
  };
}
