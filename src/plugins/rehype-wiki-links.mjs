import fs from "node:fs";

// Link the first prose mention only. Do not change headings, existing links,
// captions, tables, code, or questions whose text is used in structured data.
export function rehypeWikiLinks() {
  return (tree) => {
    const file = "src/data/kb/entities.json";
    if (!fs.existsSync(file)) return;
    const entries = JSON.parse(fs.readFileSync(file, "utf8"));
    const targets = new Map(entries.map(e => [e.title.toLowerCase(),e.url]));
    const names = [...targets.keys()].sort((a,b) => b.length - a.length);
    const re = new RegExp("\\b(" + names.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b", "gi");
    const seen = new Set();
    function inline(node) {
      if (node.type === "element" && ["strong", "em", "p"].includes(node.tagName)) {
        node.children = node.children.flatMap(inline);
      }
      if (node.type !== "text") return [node];
      const nodes = [];
      let cursor = 0;
      for (const m of node.value.matchAll(re)) {
        const id=m[0].toLowerCase();
        if (seen.has(id)) continue;
        seen.add(id);
        nodes.push({type:"text",value:node.value.slice(cursor,m.index)},
          {type:"element",tagName:"a",properties:{href:targets.get(id)},children:[{type:"text",value:m[0]}]});
        cursor=m.index + m[0].length;
      }
      return [...nodes,{type:"text",value:node.value.slice(cursor)}];
    }
    for (const el of tree.children) {
      if (el.properties?.id === "frequently-asked-questions") break;
      if (el.tagName === "p") inline(el);
    }
  };
}
