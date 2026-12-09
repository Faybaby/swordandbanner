import fs from "node:fs";
import path from "node:path";

const TODO_RE = /\[IMAGE_TODO:\s*([^\]]+)\]/g;

/**
 * Print a build-time IMAGE_TODO inventory.
 * Placeholders stay in the HTML only when showTodoPlaceholders is true.
 * @param {{ root: string, show: boolean }} options
 */
export function imageTodoInventory(options) {
  return {
    name: "image-todo-inventory",
    hooks: {
      "astro:build:done": () => {
        const contentDir = path.join(options.root, "content");
        const files = fs
          .readdirSync(contentDir)
          .filter((name) => name.endsWith(".md"))
          .sort();
        /** @type {string[]} */
        const lines = [];
        for (const name of files) {
          const markdown = fs.readFileSync(path.join(contentDir, name), "utf8");
          for (const match of markdown.matchAll(TODO_RE)) {
            lines.push(`- content/${name}: ${match[1].trim()}`);
          }
        }
        if (options.show) {
          console.log(
            `\n[image-todo] showTodoPlaceholders=true. Rendered ${lines.length} placeholder(s) as tip boxes.`,
          );
        } else {
          console.log(
            "\n[image-todo] showTodoPlaceholders=false. Placeholders were omitted from HTML.",
          );
          console.log("[image-todo] TODO inventory:");
        }
        if (lines.length === 0) {
          console.log("[image-todo] No IMAGE_TODO markers in content/.");
        } else if (!options.show) {
          console.log(lines.join("\n"));
        } else {
          console.log(lines.join("\n"));
        }
      },
    },
  };
}
