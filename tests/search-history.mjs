import {chromium} from "playwright-core";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {resolve,sep} from "node:path";
const dist=resolve("dist"),origin="http://localhost";
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
 for(const width of [1280,375]) {
  const page=await browser.newPage({viewport:{width,height:800},hasTouch:width<500,reducedMotion:"reduce"});
  const errors=[]; page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url()),path=resolve(dist,"."+url.pathname,url.pathname.endsWith("/")?"index.html":"");
    return url.origin===origin && path.startsWith(dist+sep) && existsSync(path)?route.fulfill({path}):route.abort();
  });
  await page.addInitScript(()=>{window.events=[];window.analytics=[];window.gtag=(...a)=>window.analytics.push(a);window.addEventListener("guide:event",e=>window.events.push(e.detail))});
  await page.goto(origin+"/");
  const input=page.locator("#search-page"),history=page.locator("main .finder-history"),results=page.locator("main .finder-result"),key="sb-search-recent-v22";
  const storage=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||"[]"),key);
  await input.fill("knigth"); await results.first().waitFor();
  assert.equal(await results.first().getAttribute("href"),"/wiki/#knight");
  assert.deepEqual(await storage(),[]);
  const correction=page.locator("main .finder-correction").filter({hasText:/^Knight$/i}).first();
  await correction.waitFor(); await correction.click();
  assert.equal((await input.inputValue()).toLowerCase(),"knight");
  assert.deepEqual((await storage()).map(x=>x.toLowerCase()),["knight"]);
  await page.reload(); await input.focus(); await history.waitFor();
  assert.match(await history.textContent(),/Recent searches/);
  await history.locator(".finder-history-term").first().click(); await results.first().waitFor();
  assert.equal(await results.first().getAttribute("href"),"/wiki/#knight");
  await page.locator("main .finder-clear").click(); await history.waitFor();
  await input.press("ArrowDown"); assert(await history.locator(".finder-history-term").first().evaluate(el=>el===document.activeElement));
  await history.locator(".finder-history-clear").click(); assert.deepEqual(await storage(),[]); assert(await history.isHidden());
  await input.fill("garr"); await results.first().waitFor();
  const suggestion=page.locator("main .completions button").first(); await suggestion.click();
  assert.equal((await storage()).length,1);
  await input.fill("unknownqzxjy"); await page.getByText(/No matching results/).waitFor(); await input.press("Enter");
  await page.locator("main .finder-clear").click();
  await history.waitFor(); assert.match(await history.textContent(),/unknownqzxjy/);
  await history.locator(".finder-history-clear").click(); await input.fill("private@example.com"); await input.press("Enter");
  assert.deepEqual(await storage(),[]);
  assert.deepEqual(await page.evaluate(()=>window.analytics),[]);
  await page.locator("main .finder-clear").click(); await page.locator(".find-toggle").click();
  const h=page.locator("#search-header");await h.fill("knigth");await page.locator("dialog .finder-result").first().waitFor();
  await h.press("Escape");assert(await page.locator(".find-toggle").evaluate(el=>el===document.activeElement));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.close();console.log(width+": explicit fuzzy correction, local confirmed history, persistence, clear, keyboard, privacy and modal passed");
 }
} finally {await browser.close()}
