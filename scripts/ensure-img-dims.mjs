import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "parse5";
import sharp from "sharp";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const sizeCache = new Map();

function* images(node) {
  if (node.tagName === "img") yield node;
  for (const child of node.childNodes ?? []) yield* images(child);
}

async function probe(file) {
  if (!sizeCache.has(file)) {
    const meta = await sharp(file).metadata();
    const { width, height } = meta.autoOrient ?? meta;
    if (!(width > 0 && height > 0)) throw Error("No intrinsic dimensions");
    sizeCache.set(file, { width, height });
  }
  return sizeCache.get(file);
}

let patched = 0;
for (const name of fs.readdirSync(dist, { recursive: true })) {
  if (!name.endsWith(".html")) continue;
  const file = path.join(dist, name);
  const html = fs.readFileSync(file, "utf8");
  const base = new URL(name, "https://build.invalid/");
  const edits = [];
  for (const img of images(parse(html, { sourceCodeLocationInfo: true }))) {
    const attrs = Object.fromEntries(img.attrs.map(({ name, value }) => [name, value]));
    if (!attrs.src) throw Error(`${name}: missing image src`);
    const url = new URL(attrs.src, base);
    // Never fetch third-party assets or invent dimensions during a build.
    if (url.origin !== base.origin) {
      if (!(Number(attrs.width) > 0 && Number(attrs.height) > 0)) {
        throw Error(`${name}: provide dimensions for remote image ${attrs.src}`);
      }
      continue;
    }
    let size;
    try {
      const local = path.resolve(dist, "." + decodeURIComponent(url.pathname));
      if (!local.startsWith(dist)) throw Error("Image outside dist");
      size = await probe(local);
    } catch (cause) {
      throw Error(`${name}: cannot measure local image ${attrs.src}`, { cause });
    }
    // Rewrite only the original attribute spans, leaving all other markup intact.
    const loc = img.sourceCodeLocation;
    const insert = loc.startOffset + 4;
    for (const [key, value] of Object.entries(size)) {
      if (attrs[key] === String(value)) continue;
      const span = loc.attrs[key];
      const attr = `${key}="${value}"`;
      edits.push(span ? [span.startOffset, span.endOffset, attr] : [insert, insert, " " + attr]);
    }
  }
  if (edits.length) {
    let out = html;
    for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0])) {
      out = out.slice(0, start) + text + out.slice(end);
    }
    fs.writeFileSync(file, out);
    patched += edits.length;
  }
}
console.log(`ensure-img-dims: measured ${sizeCache.size} local files, corrected ${patched} attributes`);
