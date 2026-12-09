import fs from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const width = 1200;
const height = 630;
const rgba = new Uint8Array(width * height * 4);

function clamp(n) {
  return n < 0 ? 0 : n > 255 ? 255 : n;
}

function setPixel(x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= width || y >= height || a <= 0) return;
  const i = (y * width + x) * 4;
  if (a >= 255) {
    rgba[i] = r;
    rgba[i + 1] = g;
    rgba[i + 2] = b;
    rgba[i + 3] = 255;
    return;
  }
  const sa = a / 255;
  const da = rgba[i + 3] / 255;
  const out = sa + da * (1 - sa);
  rgba[i] = clamp((r * sa + rgba[i] * da * (1 - sa)) / out);
  rgba[i + 1] = clamp((g * sa + rgba[i + 1] * da * (1 - sa)) / out);
  rgba[i + 2] = clamp((b * sa + rgba[i + 2] * da * (1 - sa)) / out);
  rgba[i + 3] = clamp(out * 255);
}

function fill(r, g, b) {
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = r;
    rgba[i + 1] = g;
    rgba[i + 2] = b;
    rgba[i + 3] = 255;
  }
}

function gradient() {
  for (let y = 0; y < height; y += 1) {
    const t = y / (height - 1);
    const r = 2 + (11 - 2) * t;
    const g = 6 + (18 - 6) * t;
    const b = 23 + (32 - 23) * t;
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
  }
}

function softCircle(cx, cy, radius, r, g, b, peak) {
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(width - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(height - 1, Math.ceil(cy + radius));
  const rr = radius * radius;
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d > rr) continue;
      const falloff = 1 - Math.sqrt(d) / radius;
      setPixel(x, y, r, g, b, peak * falloff * falloff);
    }
  }
}

function disc(cx, cy, radius, r, g, b, a = 255) {
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(width - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(height - 1, Math.ceil(cy + radius));
  const rr = radius * radius;
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= rr) setPixel(x, y, r, g, b, a);
    }
  }
}

function roundRect(x, y, w, h, radius, r, g, b, a = 255) {
  const rad = Math.min(radius, w / 2, h / 2);
  for (let py = Math.floor(y); py < y + h; py += 1) {
    for (let px = Math.floor(x); px < x + w; px += 1) {
      let inside = true;
      if (px < x + rad && py < y + rad) {
        inside = (px - (x + rad)) ** 2 + (py - (y + rad)) ** 2 <= rad * rad;
      } else if (px > x + w - rad && py < y + rad) {
        inside = (px - (x + w - rad)) ** 2 + (py - (y + rad)) ** 2 <= rad * rad;
      } else if (px < x + rad && py > y + h - rad) {
        inside = (px - (x + rad)) ** 2 + (py - (y + h - rad)) ** 2 <= rad * rad;
      } else if (px > x + w - rad && py > y + h - rad) {
        inside = (px - (x + w - rad)) ** 2 + (py - (y + h - rad)) ** 2 <= rad * rad;
      }
      if (inside) setPixel(px, py, r, g, b, a);
    }
  }
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng() {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const start = y * (width * 4 + 1);
    raw[start] = 0;
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), start + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

fill(11, 18, 32);
gradient();
softCircle(860, 180, 420, 34, 211, 238, 150);
softCircle(980, 260, 260, 14, 116, 144, 90);
softCircle(220, 520, 280, 30, 41, 59, 80);

const rand = mulberry32(9990001);
for (let n = 0; n < 180; n += 1) {
  const x = Math.floor(rand() * width);
  const y = Math.floor(rand() * height);
  const bright = 180 + Math.floor(rand() * 75);
  const size = rand() > 0.92 ? 2 : 1;
  disc(x, y, size, bright, bright, bright, 140 + Math.floor(rand() * 100));
}

roundRect(250, 318, 560, 78, 36, 226, 232, 240);
roundRect(300, 248, 92, 78, 12, 148, 163, 184);
roundRect(408, 236, 110, 90, 12, 203, 213, 225);
roundRect(534, 248, 96, 78, 12, 148, 163, 184);
roundRect(690, 286, 150, 64, 28, 241, 245, 249);
disc(790, 318, 16, 34, 211, 238);
disc(748, 318, 7, 15, 23, 42);
softCircle(230, 356, 90, 34, 211, 238, 200);
disc(268, 356, 22, 8, 47, 73);
disc(300, 356, 16, 8, 47, 73);
roundRect(360, 344, 70, 10, 4, 15, 23, 42, 180);
roundRect(470, 344, 90, 10, 4, 15, 23, 42, 180);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "public", "images", "hero.png");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, encodePng());
console.log(`wrote ${target}`);
