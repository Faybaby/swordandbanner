// Build first. CHROME_PATH=/usr/bin/chromium node tests/search.mjs
// Serve all requests from dist via Playwright, including one simulated failed index request.
import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {existsSync, readFileSync} from "node:fs";
import {resolve, sep} from "node:path";

const dist = resolve("dist");
const origin = "http://localhost";
const targets = {
  "recruit knight": "/guides/recruitment-settlement-specialty/#how-to-recruit-knights",
  "garrison limit": "/guides/garrison-limits/#quick-answer",
  "troop wages": "/#wage-planner",
  "demo release date": "/guides/demo-vs-full-game/#when-did-the-demo-launch",
};
const config = JSON.parse(readFileSync("src/data/recommended-queries.json","utf8"));
const suggestions = Object.fromEntries(config.recommended_queries.map(r=>[r.query, r.target_url+"#"+r.anchor]));
const count=Object.keys(suggestions).length;
const browser = await chromium.launch({executablePath: process.env.CHROME_PATH});
try {
  for (const [width, height] of [[1280,800], [375,812]]) {
    const page = await browser.newPage({viewport:{width,height}, hasTouch:width < 500, reducedMotion:"reduce"});
    page.setDefaultTimeout(18000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    let requests = 0, bundles = 0;
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      const path = resolve(dist, "." + url.pathname, url.pathname.endsWith("/") ? "index.html" : "");
      if (url.origin !== origin || !path.startsWith(dist + sep) || !existsSync(path)) return route.abort();
      if (/\/(finder|rank)\.[^.]+\.js$/.test(url.pathname)) bundles++;
      if (url.pathname === "/search-index.json" && ++requests === 1) return route.fulfill({status:503});
      return route.fulfill({path});
    });
    await page.addInitScript(() => {
      window.events = [];
      window.addEventListener("guide:event", e => window.events.push(e.detail));
    });
    await page.goto(origin + "/");
    const input = page.locator("#search-page");
    const results = page.locator("main .finder-result");
    const filter = page.locator("main .finder-toolbar select");
    const first = results.first();
    const assertHit = async path => {
      await first.waitFor();
      assert.equal(await first.getAttribute("href"), path);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    const checkSuggestions = async () => {
      assert.equal(await page.locator('main [data-suggestions] [data-query]').count(), count);
      for (const [query, path] of Object.entries(suggestions)) {
        const chip = page.locator('main [data-suggestions] [data-query="' + query + '"]');
        assert.equal(await chip.getAttribute("href"),path);
        await chip.click();
        await assertHit(path);
        assert.equal(await input.inputValue(), query);
        assert(await page.evaluate(term=>window.events.some(e=>e.name==="query_click" &&
          e.params.search_term===term.toLowerCase() && e.params.target_url.startsWith("/")),query));
        assert.equal(await page.locator("main [data-suggestions]:visible").count(),0);
        const url = new URL(path, origin);
        const html = resolve(dist, "." + url.pathname, "index.html");
        assert(readFileSync(html, "utf8").includes('id="' + url.hash.slice(1) + '"'), path);
        await input.press("Escape");
      }
    };
    assert.equal(requests,0);
    assert.equal(bundles,0);
    assert.equal(await input.getAttribute("placeholder"),config.search_placeholder);
    assert.equal(await results.count(),0);
    assert.equal(await page.locator("main .finder-clear:visible").count(),0);
    const toolTop = () => page.locator("#tool").evaluate(el => el.getBoundingClientRect().top + scrollY);
    await page.evaluate(()=>document.fonts.ready);
    const initialTop = await toolTop();
    const header = page.locator("#search-header");
    await page.keyboard.press("/");
    assert(await header.evaluate(el => document.activeElement === el));
    const ready = page.waitForResponse(response => response.url().endsWith("search-index.json") && response.ok());
    await page.locator("header .finder-help nav").waitFor();
    assert.equal(await page.locator("dialog .finder-help > a").count(),3);
    await page.locator("header .finder-retry").click();
    await ready;
    await header.fill("Knight");
    await page.locator("header .finder-result").first().waitFor();
    assert.equal(requests,2);
    await header.press("Escape");
    await page.locator("dialog").first().waitFor({state:"hidden"});
    assert.equal(await toolTop(),initialTop);
    await input.focus();
    assert.equal(await toolTop(),initialTop);

    await page.locator("#search-page").scrollIntoViewIfNeeded();
    await input.fill("Knight");
    await assertHit("/wiki/#knight");
    assert(await page.locator("main [data-search-panel]").evaluate(panel =>
      panel.getBoundingClientRect().bottom + 11.9 <= document.querySelector("#wage-planner").getBoundingClientRect().top));
    assert.match(await first.textContent(),/Silver\/day/);
    assert.equal(await page.locator("main .finder-source").first().getAttribute("href"),"/guides/human-troop-upgrade-routes/#knight");
    assert(await toolTop()>initialTop);
    assert.equal(await results.count(),4);
    assert.match(await page.locator("main [data-search-status]").textContent(),/\d+ results for “Knight”/);
    assert.equal(await page.locator("main .finder-all").getAttribute("href"),"/search/?q=Knight");
    await filter.selectOption("Troops");
    assert.deepEqual([...new Set(await results.locator("small").allTextContents())],["troop"]);
    await input.fill("knigth");
    await assertHit("/wiki/#knight");
    assert.equal(await filter.inputValue(),"");
    await input.fill("hire a knight");
    await assertHit(targets["recruit knight"]);
    await input.fill("peasant archer longbowman");
    await assertHit("/guides/human-troop-upgrade-routes/#getting-started");
    assert.equal(await first.locator("strong").textContent(),"Peasant → Archer → Longbowman");
    await input.fill("garr");
    await first.waitFor();
    const completion = page.locator("main .completions button").first();
    const suggested = await completion.innerText();
    await completion.click();
    assert.equal(await input.inputValue(),suggested);
    await input.fill("garr");
    const shown = await results.count();
    const columns=await page.locator("main .finder-list").evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length);
    assert.equal(columns,width>=800?2:1);
    await page.locator("main .finder-more").click();
    assert(await results.count() > shown);
    await input.press("Escape");
    assert.equal(await input.inputValue(),"");
    await input.fill("qzxjy");
    await page.getByText(/No matching results/).waitFor();
    assert.equal(await page.locator("main .finder-help nav a").count(),5);
    assert.equal(await page.locator("main [data-query]:visible").count(),count);
    await page.waitForFunction(() => window.events.some(e => e.name === "zero_result" && e.params.result_count === 0));
    await page.locator("main .finder-clear").click();
    assert(await input.evaluate(el => document.activeElement === el));
    assert.equal(await input.getAttribute("aria-expanded"),"false");
    await checkSuggestions();
    assert.equal(await toolTop(),initialTop);
    await page.locator(".find-toggle").click();
    await header.fill("garrison");
    await page.locator("header .finder-result").first().waitFor();
    assert(await page.locator("header dialog").evaluate(el =>
      el.open && el.clientHeight<=innerHeight && getComputedStyle(el).overflowY==="auto"));
    await page.locator("header .finder-all").click();
    await page.waitForURL(origin + "/search/?q=garrison");
    await first.waitFor();
    assert.equal(await input.inputValue(),"garrison");
    assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);
    assert.equal(requests,3);
    assert.equal(await page.locator('link[rel=canonical]').getAttribute("href"),"https://swordandbannerguide.com/search/");
    await input.press("Escape");
    assert(!new URL(page.url()).search);
    await checkSuggestions();
    await page.goto(origin + "/guides/");
    await checkSuggestions();
    await page.goto(origin+"/read/");
    const launcher = page.locator(".reading-topbar .find-toggle");
    await launcher.click();
    assert(await header.evaluate(el=>el===document.activeElement));
    await header.fill("knight");
    const modalLink=page.locator("dialog .finder-result").first();
    await modalLink.waitFor();
    assert.equal(await modalLink.getAttribute("href"),"/wiki/#knight");
    assert(await page.locator("#quick-search").evaluate(el=>el.clientWidth>=el.scrollWidth));
    await header.press("ArrowDown");
    await header.press("ArrowDown");
    await header.press("ArrowUp");
    assert.equal(await modalLink.getAttribute("aria-selected"),"true");
    await header.press("Escape");
    await page.locator("#quick-search").waitFor({state:"hidden"});
    assert(await launcher.evaluate(el=>el===document.activeElement));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for (const [term, path] of Object.entries(targets)) {
      await page.goto(origin + "/");
      const chip = page.locator('main [data-suggestions] [data-query="' + term + '"]');
      if (await chip.count()) await chip.click();
      else await input.fill(term);
      await assertHit(path);
      assert.equal(await input.inputValue(),term);
      if (width >= 500) {
        await input.press("ArrowDown");
        assert.equal(await first.getAttribute("aria-selected"),"true");
        await input.press("Enter");
      } else await first.tap();
      await page.waitForURL(origin + path);
      await page.locator("#" + path.split("#")[1]).waitFor({state:"attached"});
      if (!path.startsWith("/#")) {
        await page.goBack();
        await assertHit(path);
        assert.equal(await input.inputValue(),term);
      }
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width + "×" + height + " search retry, filters, suggestions, selection, navigation, history and no-result events passed");
  }
  const noJs=await browser.newPage({javaScriptEnabled:false});
  await noJs.route("**/*",route=>{
    const u=new URL(route.request().url());
    const path=resolve(dist,"."+u.pathname,u.pathname.endsWith("/")?"index.html":"");
    if (u.origin!==origin || !path.startsWith(dist+sep) || !existsSync(path)) return route.abort();
    return route.fulfill({path});
  });
  for (const [term,path] of Object.entries(suggestions)) {
    await noJs.goto(origin+"/");
    await noJs.locator('main [data-query="'+term+'"]').click();
    assert.equal(noJs.url(),origin+path);
    await noJs.locator("#"+path.split("#")[1]).waitFor({state:"attached"});
  }
  await noJs.close();
  console.log("Recommended destinations reachable without JavaScript");
} finally {
  await browser.close();
}
