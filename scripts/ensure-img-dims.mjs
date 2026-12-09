import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const sizeCache = new Map();

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (entry.name.endsWith(".html")) acc.push(full);
  }
  return acc;
}

function probe(relSrc) {
  if (!relSrc || !relSrc.startsWith("/")) return null;
  if (sizeCache.has(relSrc)) return sizeCache.get(relSrc);
  const file = path.join(dist, relSrc.replace(/^\//, ""));
  if (!fs.existsSync(file)) {
    sizeCache.set(relSrc, null);
    return null;
  }
  try {
    const out = execFileSync(
      "python3",
      ["-c", "from PIL import Image; import sys; im=Image.open(sys.argv[1]); print(f'{im.size[0]}x{im.size[1]}')", file],
      { encoding: "utf8" },
    ).trim();
    const [w, h] = out.split("x").map(Number);
    const size = Number.isFinite(w) && Number.isFinite(h) ? { w, h } : null;
    sizeCache.set(relSrc, size);
    return size;
  } catch {
    sizeCache.set(relSrc, null);
    return null;
  }
}

let patched = 0;
for (const file of walk(dist)) {
  const html = fs.readFileSync(file, "utf8");
  const next = html.replace(/<img\b[^>]*>/g, (tag) => {
    const src = tag.match(/\bsrc="([^"]+)"/)?.[1] || "";
    const size = probe(src.split("?")[0]);
    let out = tag;
    if (size) {
      if (/\bwidth="[^"]*"/.test(out)) out = out.replace(/\bwidth="[^"]*"/, `width="${size.w}"`);
      else out = out.replace(/<img\b/, `<img width="${size.w}"`);
      if (/\bheight="[^"]*"/.test(out)) out = out.replace(/\bheight="[^"]*"/, `height="${size.h}"`);
      else out = out.replace(/<img\b/, `<img height="${size.h}"`);
      patched += 1;
      return out;
    }
    if (/\bwidth=/.test(tag) && /\bheight=/.test(tag)) return tag;
    if (!/\bwidth=/.test(out)) out = out.replace(/<img\b/, '<img width="1200"');
    if (!/\bheight=/.test(out)) out = out.replace(/<img\b/, '<img height="630"');
    patched += 1;
    return out;
  });
  if (next !== html) fs.writeFileSync(file, next);
}
console.log(`ensure-img-dims: patched ${patched} <img> tag(s)`);
