/** Insert an ad comment before the second H2 (mid-article). */
export function rehypeAdSlots() {
  return (tree) => {
    if (!tree.children) return;
    const h2Indexes = tree.children
      .map((node, index) =>
        node.type === "element" && node.tagName === "h2" ? index : -1,
      )
      .filter((index) => index >= 0);
    if (h2Indexes.length < 2) return;
    const at = h2Indexes[1];
    tree.children.splice(at, 0, { type: "comment", value: " Ad Slot " });
  };
}
