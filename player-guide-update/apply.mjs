// Run after generating the static site. Only the supplied additions may be created or changed.
import {readFileSync, writeFileSync, existsSync, mkdirSync, lstatSync} from 'node:fs';
import {dirname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const folder = dirname(fileURLToPath(import.meta.url));
const read = path => readFileSync(path, 'utf8');
const plan = JSON.parse(read(resolve(folder, 'manifest.json')));
const root = resolve(folder, '..', plan.output);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const target = file => {
  const abs = resolve(root, file);
  assert(abs.startsWith(root + sep), 'Invalid guide path ' + file);
  for (let p = abs; p !== root; p = dirname(p)) {
    if (existsSync(p)) assert(!lstatSync(p).isSymbolicLink(), 'Unexpected symlink ' + p);
  }
  return abs;
};
const pending = new Map();
function put(file, value) {
  assert(!pending.has(file), 'Duplicate guide change ' + file);
  pending.set(file, Buffer.from(value));
}
function checkPage(file, html) {
  const url = plan.origin + '/' + file.slice(0, -'index.html'.length);
  const tags = [...html.matchAll(/<link\b[^>]*\brel=["']canonical["'][^>]*>/gi)];
  assert.equal(tags.length, 1, 'Canonical count on ' + file);
  assert.equal(/\bhref=["']([^"']+)["']/i.exec(tags[0][0])?.[1], url, 'Canonical drift on ' + file);
  assert.equal((html.match(/<h1(?:\s|>)/gi) ?? []).length, 1, 'Heading count on ' + file);
  assert.equal((html.match(/\bsrc=["']\/player-guide\/guide\.js(?:\?[^"']*)?["']/g) ?? []).length, 1, 'Missing guide script on ' + file);
  assert((html.match(/\bid=["']player-reference["']/g) ?? []).length <= 1, 'Duplicate section on ' + file);
  for (const m of html.matchAll(/\b(?:src|href)=["']\/(player-guide\/[^"?#']+)/g)) {
    assert(Object.hasOwn(plan.files,m[1]), 'Missing guide asset ' + m[1] + ' on ' + file);
  }
}
function merge() {
  assert(existsSync(root) && !lstatSync(root).isSymbolicLink(), 'Expected build folder ' + root);
  // Preflight every change before writing any generated file.
  for (const [file, signature] of Object.entries(plan.files)) {
    const dest = target(file);
    const asset = readFileSync(resolve(folder,'files',file));
    assert.equal(sha(asset), signature, 'Check source bytes for ' + file);
    if (file.endsWith('.html')) checkPage(file, asset.toString('utf8'));
    if (existsSync(dest)) {
      assert.equal(sha(readFileSync(dest)), signature, 'Occupied page or asset path ' + file);
    } else put(file, asset);
  }
  for (const page of plan.pages) {
    const {file, edits, head, after, block} = page;
    const old = read(target(file));
    if (old.includes(block) && old.includes(head)) {
      checkPage(file, old);
      continue;
    }
    assert(!old.includes('/player-guide/guide.js') && !old.includes('id="player-reference"'), 'Partial or stale update on ' + file);
    let html = old;
    for (const [find, replacement, count] of edits) {
      const pieces = html.split(find);
      assert.equal(pieces.length, count + 1, 'Review revised text on ' + file + ' near ' + find.slice(0,70));
      html = pieces.join(replacement);
    }
    // Keep the search box, quick answer and control panels in their original order.
    // Use element boundaries so edits to guide descriptions cannot invalidate a build.
    const marker = file === 'index.html'
      ? /<section\b[^>]*\bid="library"[^>]*>/g
      : file === 'guides/index.html'
        ? /<div\b[^>]*\bid="catalog-filters"[^>]*>/g
        : /<aside\b[^>]*class="quick-answer(?: [^"]*)?"[^>]*>[\s\S]*?<\/aside>/g;
    const matches = [...html.matchAll(marker)];
    let end;
    if (matches.length === 1) {
      end = matches[0].index + (file.startsWith('guides/') && file !== 'guides/index.html' ? matches[0][0].length : 0);
    } else {
      const pos = html.indexOf(after);
      assert(matches.length === 0 && pos >= 0 && pos === html.lastIndexOf(after), 'Review insertion point on ' + file);
      end = pos + after.length;
    }
    html = html.slice(0, end) + block + html.slice(end);
    assert.equal(html.split('</head>').length, 2, 'Head insertion on ' + file);
    html = html.replace('</head>', () => head + '</head>');
    checkPage(file, html);
    put(file, html);
  }
  if (plan.search.length) {
    const file = 'search-index.json';
    const list = JSON.parse(read(target(file)));
    const previous = list.length;
    assert(Array.isArray(list), 'Unexpected search index format');
    for (const entry of plan.search) {
      const matches = list.filter(r => r.url === entry.url || (entry.id && r.id === entry.id));
      if (matches.length) assert.deepEqual(matches, [entry], 'Search conflict for ' + entry.url);
      else list.push(entry);
    }
    if (list.length !== previous) put(file, JSON.stringify(list));
  }
  if (plan.sitemap) {
    const {file, records} = plan.sitemap;
    const old = read(target(file));
    assert.equal(old.split('</urlset>').length, 2, 'Unexpected sitemap ' + file);
    let additions = '';
    for (const [loc, record] of records) {
      const count = [...old.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].filter(m => m[1] === loc).length;
      assert(count <= 1, 'Duplicate sitemap location ' + loc);
      if (!count) additions += record;
    }
    if (additions) put(file, old.replace('</urlset>', () => additions + '</urlset>'));
  }
  for (const [file, bytes] of pending) {
    const dest = target(file);
    mkdirSync(dirname(dest), {recursive:true});
    writeFileSync(dest, bytes);
    assert.equal(sha(readFileSync(dest)), sha(bytes), 'Failed to verify ' + file);
  }
  console.log('Guide integration', plan.origin, plan.pages.length, 'enhanced pages,', plan.routes.length, 'new routes,', pending.size, 'files written.');
}
const cfg = resolve(folder, '..', 'site.config.json');
if (plan.profile && existsSync(cfg) && JSON.parse(read(cfg)).domain !== plan.origin.slice(8)) {
  console.log('Guide integration skipped for alternate site profile.');
} else {
  merge();
}
