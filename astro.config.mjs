import { rehypeWikiLinks } from "./src/plugins/rehype-wiki-links.mjs";
import { generateKnowledge } from "./src/lib/knowledge-build.ts";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import rehypeSlug from "rehype-slug";
import { loadSiteConfig } from "./src/lib/site-config.mjs";
import { rehypeImageTodo } from "./src/plugins/rehype-image-todo.mjs";
import { rehypeWrapTables } from "./src/plugins/rehype-wrap-tables.mjs";
import { rehypeLazyImages } from "./src/plugins/rehype-lazy-images.mjs";
import { rehypeAdSlots } from "./src/plugins/rehype-ad-slots.mjs";
import { rehypeDropQuickAnswer } from "./src/plugins/rehype-drop-quick-answer.mjs";
import { imageTodoInventory } from "./src/integrations/image-todo-inventory.mjs";
import { getAdsensePubId } from "./src/lib/adsense.mjs";
import { adsenseOutputs } from "./src/integrations/adsense-outputs.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const site = loadSiteConfig(root);
const base = site.pathPrefix || "/";

export default defineConfig({
  site: `https://${site.domain}`,
  base,
  trailingSlash: "always",
  compressHTML: false,
  vite: {
    // Reuse the search and navigation bundles instead of repeating them in each page.
    build: { assetsInlineLimit: 1024 },
    plugins: [tailwindcss()],
  },
  integrations: [
    { name:"guide-knowledge", hooks:{
      "astro:config:setup": () => generateKnowledge(),
      "astro:server:setup": ({server}) => server.watcher.on("change", file => {
        if (file.includes("/content/") && file.endsWith(".md")) generateKnowledge();
      })
    }},
    adsenseOutputs({ pubId: getAdsensePubId(site) }),
    imageTodoInventory({
      root,
      show: site.showTodoPlaceholders !== false,
    }),
  ],
  markdown: {
    rehypePlugins: [
      rehypeSlug,
      rehypeDropQuickAnswer,
      ...(site.isMixed ? [rehypeWikiLinks] : []),
      [rehypeImageTodo, { show: site.showTodoPlaceholders !== false }],
      rehypeWrapTables,
      rehypeLazyImages,
      [rehypeAdSlots, { pubId: getAdsensePubId(site) }],
    ],
  },
});
