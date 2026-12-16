import type { APIRoute } from "astro";
import sharp from "sharp";
import { ranks, items, palette } from "../../lib/pay-art";

// The browser fetches two small strips, no per-cell requests or drawing code.
const sheets = { ranks: [ranks, 24], items: [items, 16] } as const;
export const getStaticPaths = () => Object.keys(sheets).map(sheet => ({ params: { sheet } }));

export const GET: APIRoute = async ({ params }) => {
  const [art, size] = sheets[params.sheet as keyof typeof sheets];
  const width = Object.keys(art).length * size;
  const pixels = new Uint8Array(width * size * 4);
  const rgba = Object.fromEntries(Object.entries(palette).map(([key, rgb]) => [
    key, [...rgb.match(/../g)!.map(hex => parseInt(hex, 16)), 255],
  ]));
  Object.entries(art).forEach(([name, icon], index) => {
    const rows = icon.trim().split("\n");
    if (rows.length !== size || rows.some(row => row.length !== size)) throw Error(`Invalid pixel grid for ${name}`);
    rows.forEach((row, y) => [...row].forEach((key, x) => {
      if (key === ".") return;
      if (!(key in rgba)) throw Error(`Unknown color in ${name} at ${x},${y}`);
      pixels.set(rgba[key], (width * y + size * index + x) * 4);
    }));
  });
  const data = await sharp(pixels, { raw: { width, height: size, channels: 4 } }).png({ palette: true, dither: 0 }).toBuffer();
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/png" } });
};
