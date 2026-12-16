import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parse } from 'parse5';
import sharp from 'sharp';

test('published local image attributes match intrinsic dimensions, including in reading mode', async () => {
  let count = 0;
  for (const name of fs.readdirSync('dist', { recursive: true })) {
    if (!name.endsWith('.html')) continue;
    const nodes = [parse(fs.readFileSync('dist/' + name, 'utf8'))];
    const page = new URL(name, 'https://build.invalid/');
    for (const node of nodes) {
      nodes.push(...(node.childNodes ?? []));
      if (node.tagName !== 'img') continue;
      const { src, width, height } = Object.fromEntries(node.attrs.map(a => [a.name, a.value]));
      const url = new URL(src, page);
      if (url.origin !== page.origin) continue;
      const meta = await sharp('dist' + decodeURIComponent(url.pathname)).metadata();
      const size = meta.autoOrient ?? meta;
      assert.deepEqual([+width, +height], [size.width, size.height], name + ' ' + src);
      count++;
    }
  }
  assert.ok(count > 0, 'No local images were checked');
});
