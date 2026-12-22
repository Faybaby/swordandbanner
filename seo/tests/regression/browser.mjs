// From repo root, CHROME_PATH=/path/to/chromium node seo/tests/regression/browser.mjs [baseline-dist]
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, readdirSync, realpathSync, mkdirSync } from 'node:fs';
import { extname, sep, resolve } from 'node:path';
import sharp from 'sharp'; // Astro's locked image library, only used to compare PNGs.
import { once } from 'node:events';

const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.json':'application/json', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.woff':'font/woff',
  '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.avif':'image/avif',
};
async function pixelDelta(left, right) {
  const [a,b] = await Promise.all([left, right].map(buffer => sharp(buffer).ensureAlpha().raw().toBuffer()));
  assert.equal(a.length, b.length);
  let channels = 0, maxDelta = 0;
  for (let i=0; i<a.length; i++) {
    if (a[i] !== b[i]) {
      channels++;
      maxDelta = Math.max(maxDelta, Math.abs(a[i] - b[i]));
    }
  }
  return {channels, maxDelta};
}
const servers = [];
async function serve(dir) {
  const root = realpathSync(dir);
  const server = createServer((req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = realpathSync(resolve(root, '.' + path + (path.endsWith('/') ? 'index.html' : '')));
      if (!file.startsWith(root + sep)) throw Error('outside build');
      const data = readFileSync(file);
      res.writeHead(200, {'content-type': types[extname(file)] || 'application/octet-stream'});
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}
const routes = dir => readdirSync(dir, {recursive:true}).filter(f => f.endsWith('.html'))
  .map(f => '/' + f.replaceAll(sep,'/').replace(/(^|\/)index\.html$/, '$1')).sort();
const paths = routes('dist');
assert.ok(paths.includes('/'));
const report = {
  scope: 'Offline Chromium on loopback, third-party traffic blocked. No production, CDN or field measurements.',
  compared: !!process.argv[2], pagesPerViewport: paths.length,
  method: 'Visible body text and first viewport PNGs after fonts, local visible images and paint. No baseline means no visual comparison.',
  tolerance: 'At most 100 color channels per viewport with no channel differing by more than 2/255. Non-identical PNGs are logged separately.',
  lab: 'Single unthrottled home navigation per viewport. FCP and latest observed LCP candidate at capture, not final Core Web Vitals.',
  checks: [], failures: [],
};
const fail = message => { report.failures.push(message); console.error(message); };
async function session(browser, origin, viewport, isMobile, original) {
  const page = await browser.newPage({ viewport, isMobile, hasTouch: isMobile, reducedMotion:'reduce', serviceWorkers:'block' });
  page.setDefaultTimeout(18000);
  await page.context().route('**/*', async route => {
    const url = new URL(route.request().url());
    if (![origin,original].includes(url.origin)) return route.abort();
    // Buffer both local images before delivery to avoid different progressive decode passes.
    if (original && route.request().resourceType()==='image') {
      const response = await route.fetch({maxRedirects:0});
      await route.fulfill({response, body:await response.body()});
      await response.dispose();
      return;
    }
    return route.continue();
  });
  page.on('pageerror', e => fail(page.url().replace(origin, '') + ' ' + e.message));
  page.on('response', r => { if (r.status() >= 400) fail(r.url().replace(origin,'') + ' HTTP ' + r.status()); });
  await page.addInitScript(() => {
    if (PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) {
      new PerformanceObserver(list => { window.lastLcp = list.getEntries().at(-1).startTime; })
        .observe({type:'largest-contentful-paint', buffered:true});
    }
  });
  return page;
}
async function rendered(page, url, compare) {
  const response = await page.goto(url);
  assert.equal(response.status(), 200, url);
  const data = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled([...document.images].filter(img => img.getBoundingClientRect().height > 0 && img.getBoundingClientRect().top < innerHeight)
      .map(img => img.decode()));
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      text: document.body.innerText, title: document.title,
      description: document.querySelector('meta[name="description"]')?.content
    };
  });
  let image = null;
  if (compare) {
    // Let Chromium finish replacing lower-resolution tiles before comparing a scaled JPEG.
    const capture = () => page.screenshot({animations:'disabled', caret:'hide'});
    const localPhoto = await page.evaluate(() => [...document.images].some(el =>
      el.getBoundingClientRect().top < innerHeight && el.getBoundingClientRect().bottom > 0 &&
      el.src.startsWith(location.origin+'/') && el.naturalWidth > 1000));
    if (localPhoto) {
      await page.waitForTimeout(350);
      let last = await capture();
      for (let frame=0; frame<5; frame++) {
        await page.waitForTimeout(100);
        const next = await capture();
        if (next.equals(last)) { image = next; break; }
        last = next;
      }
      assert(image, 'Unstable image rendering at '+url);
    } else image = await capture();
  }
  return {...data, image};
}
async function interactions(page, origin, checks) {
  const action = selector => page.locator(selector).first().click();
  await page.goto(origin + '/');
  const mult = page.locator('[data-pay-mult]');
  const daily = () => page.locator('[data-kpi="daily"]').innerText();
  assert.equal(await daily(), '66');
  await mult.locator('xpath=ancestor::details/summary').click();
  await mult.fill('2');
  assert.equal(await daily(), '132');
  await mult.fill('10');
  assert.equal(await daily(), '132');
  await page.reload();
  assert.equal(await mult.inputValue(), '2');
  assert.equal(await daily(), '132');
  await action('[data-reset]');
  assert.equal(await daily(), '66');
  assert.equal(await page.evaluate(() => localStorage.getItem('sword-banner-payroll-calc-v2')), null);
  checks.push('payroll, invalid multiplier, reload, reset');

  const leaf = 'recruitment-settlement-specialty';
  await page.goto(origin + '/search/');
  await page.locator('main [data-search-input]').last().fill('recruit knight');
  const answer = '/guides/' + leaf + '/#how-to-recruit-knights';
  await action('main [data-search-panel] a[href="' + answer + '"]');
  await page.waitForURL(origin + answer);
  assert(await page.locator('#how-to-recruit-knights').isVisible());
  checks.push('guide search and answer navigation');

  await page.goto(origin + '/read/');
  const toggle = page.locator('[data-reading-contents-toggle]');
  if (await toggle.isVisible()) await toggle.click();
  await action('[data-read-nav="' + leaf + '"]');
  await page.waitForFunction(id => location.hash === '#' + id && Math.abs(document.getElementById(id).getBoundingClientRect().top) < 180, leaf);
  checks.push('reading contents navigation');
}
let browser;
try {
  const current = await serve('dist');
  const original = report.compared ? await serve(process.argv[2]) : null;
  if (original) assert.deepEqual(paths, routes(process.argv[2]), 'HTML route set changed');
  browser = await chromium.launch({executablePath: process.env.CHROME_PATH, args:["--disable-gpu", "--force-color-profile=srgb"]});
  report.chromium = browser.version();
  for (const viewport of [{width:390,height:844}, {width:1440,height:900}]) {
    const result = {viewport, rendered:0, sameTextAndMeta:0, sameScreenshot:0, pixelNoise:[], interactions:[]};
    report.checks.push(result);
    const mobile = viewport.width < 600;
    const page = await session(browser, current, viewport, mobile, original);
    for (const path of paths) {
      const key = viewport.width + ' ' + path;
      // Compare sequentially in the same foreground tab to avoid compositor differences.
      const before = original && await rendered(page, original + path, true);
      const now = await rendered(page, current + path, !!original);
      if (path === '/') {
        await page.waitForTimeout(150);
        result.homeLabMs = await page.evaluate(() => ({
          ttfb: Math.round(performance.getEntriesByType('navigation')[0].responseStart),
          fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
          lcpCandidate: window.lastLcp ?? null,
        }));
      }
      if (now.overflow > 1) fail(key + ' horizontal overflow ' + now.overflow);
      if (!now.text.trim()) fail(key + ' no rendered text');
      result.rendered++;
      if (original) {
        if (['title','description','text'].every(field => now[field] === before[field])) result.sameTextAndMeta++;
        else fail(key + ' text, title or description changed');
        if (now.image.equals(before.image)) result.sameScreenshot++;
        else {
          const delta = await pixelDelta(now.image, before.image);
          if (delta.maxDelta <= 2 && delta.channels <= 100) result.pixelNoise.push({path, ...delta});
          else fail(key + ' viewport screenshot changed ' + JSON.stringify(delta));
        }
      }
    }
    await interactions(page, current, result.interactions);
    console.log(result);
    // Image route handlers can still be disposing a response after the final navigation.
    await page.context().unrouteAll({behavior:'wait'});
    await page.context().close();

  }
} catch (e) { fail(e.message); }
finally {
  await browser?.close();
  for (const s of servers) s.close();
  report.status = report.failures.length ? 'failed' : 'passed';
  mkdirSync('seo/technical', {recursive:true});
  writeFileSync('seo/technical/browser-audit.json', JSON.stringify(report,null,2) + '\n');
  if (report.failures.length) process.exitCode = 1;
}
