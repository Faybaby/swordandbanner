/**
 * @param {string} value
 * @param {boolean} show
 */
function explodeText(value, show) {
  const re = /\[IMAGE_TODO:\s*([^\]]+)\]/g;
  const nodes = [];
  let last = 0;
  for (const match of value.matchAll(re)) {
    const index = match.index ?? 0;
    if (index > last) {
      nodes.push({ type: "text", value: value.slice(last, index) });
    }
    if (show) {
      const detail = match[1].trim();
      nodes.push({
        type: "element",
        tagName: "aside",
        properties: { className: ["image-todo"] },
        children: [
          {
            type: "element",
            tagName: "p",
            properties: { className: ["image-todo-kicker"] },
            children: [{ type: "text", value: "Screenshot placeholder" }],
          },
          {
            type: "element",
            tagName: "p",
            children: [{ type: "text", value: detail }],
          },
        ],
      });
    }
    last = index + match[0].length;
  }
  if (last < value.length) {
    nodes.push({ type: "text", value: value.slice(last) });
  }
  return nodes;
}

/**
 * @param {import('hast').Element} paragraph
 */
function splitParagraph(paragraph) {
  /** @type {Array<import('hast').Element | import('hast').Text>} */
  const groups = [];
  /** @type {Array<import('hast').ElementContent>} */
  let bucket = [];
  const flush = () => {
    const meaningful = bucket.filter((node) => node.type !== "text" || node.value.trim());
    if (meaningful.length) {
      groups.push({
        type: "element",
        tagName: "p",
        properties: paragraph.properties,
        children: bucket,
      });
    }
    bucket = [];
  };
  for (const child of paragraph.children) {
    if (child.type === "element" && child.tagName === "aside") {
      flush();
      groups.push(child);
      continue;
    }
    bucket.push(child);
  }
  flush();
  return groups;
}

/**
 * @param {import('hast').Root | import('hast').Element} node
 * @param {boolean} show
 */
function walk(node, show) {
  if (!node.children) return;
  /** @type {Array<import('hast').RootContent | import('hast').ElementContent>} */
  const next = [];
  for (const child of node.children) {
    if (child.type === "text" && child.value.includes("[IMAGE_TODO:")) {
      next.push(...explodeText(child.value, show));
      continue;
    }
    if (child.type === "element") {
      walk(child, show);
      if (child.tagName === "p" && child.children.some((c) => c.type === "element" && c.tagName === "aside")) {
        next.push(...splitParagraph(child));
        continue;
      }
      if (
        child.tagName === "p" &&
        child.children.every((c) => c.type === "text" && !c.value.trim())
      ) {
        continue;
      }
    }
    next.push(child);
  }
  node.children = next;
}

/**
 * Render IMAGE_TODO callouts, or drop them when showTodoPlaceholders is false.
 * @param {{ show: boolean }} options
 */
export function rehypeImageTodo(options) {
  const show = options.show !== false;
  return (tree) => {
    walk(tree, show);
  };
}
