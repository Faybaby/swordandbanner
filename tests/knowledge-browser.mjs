// Chromium checks against real build bytes. No requests can leave the test.
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import assert from "node:assert/strict";
const dist=resolve("dist"), origin="http://localhost";
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  for (const [width,height,javaScriptEnabled] of [[375,812,false],[375,812,true],[1280,800,true]]) {
    const page=await browser.newPage({viewport:{width,height},javaScriptEnabled,hasTouch:width<500,reducedMotion:"reduce"});
    const errors=[], events=[];
    page.on("pageerror",error=>errors.push(error.message));
    page.on("console", message=>{if(message.text().startsWith("test-event ")) events.push(JSON.parse(message.text().slice(11)))});
    await page.route("**/*",route=>{
      const url=new URL(route.request().url());
      const path=resolve(dist,"."+url.pathname,url.pathname.endsWith("/")?"index.html":"");
      if (url.origin!==origin || !path.startsWith(dist+sep) || !existsSync(path)) {
        errors.push(url.href);
        return route.abort();
      }
      return route.fulfill({path});
    });
    await page.addInitScript(()=>window.addEventListener("guide:event",e=>console.log("test-event "+JSON.stringify(e.detail))));
    const get = selector => page.locator(selector);
    async function visit(path) {
      await page.goto(origin+path);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+"px overflow on "+path);
    }
    if(!javaScriptEnabled) {
      for(const [path,selector,count] of [
        ["/","#library .guide-card",14],["/","#videos a[href*='watch?v=']",3],["/","#updates .guide-card",3],["/","[data-ledger-row] a",10],["/wiki/",".wiki-entry",30],
        ["/faq/",".answer-row p",22],["/category/reference/",".guide-card",3],
        ["/guides/recruitment-settlement-specialty/","#how-to-recruit-knights",1],
        ["/guides/garrison-limits/",".capacity-strip dd",5],["/guides/demo-vs-full-game/","#quick-answer",1],
        ["/guides/controls-hotkeys/",".prose table:first-of-type tbody tr",21],
      ]){
        await visit(path);
        assert.equal(await get(selector).count(),count,path+" "+selector);
      }
    } else {
      await visit("/wiki/");
      const field=get(".directory-tools input");
      await get('[data-topic="Buildings"]').click();
      assert.equal(await get(".wiki-entry:visible").count(),2);
      await get("#barracks .relation-tags a").first().click();
      await get("#garrison").waitFor();
      assert(page.url().endsWith("#garrison"));
      await field.fill("knight");
      await field.press("Enter");
      assert(page.url().endsWith("#knight"));
      await get(".relationships select").selectOption("archer");
      assert.equal(await get("[data-members]:visible:not([data-members~=archer])").count(),0);
      assert(await get("[data-members]:visible").count()>=3);
      await visit("/faq/");
      for (const [idx,count] of [22,5,5,4,5,3].entries()) {
        await get(".directory-tabs button").nth(idx).click();
        assert.equal(await get(".answer-row:visible").count(),count,"FAQ tab "+idx);
      }
      await get(".directory-tools [data-reset]").click();
      await field.fill("unmatchablezz");
      await page.waitForTimeout(900);
      assert(events.some(e=>e.name==="zero_result" && e.params.result_count===0));
      await field.fill("knights");
      await field.press("Enter");
      assert.equal(await get("details.answer-row[open]").count(),1);
      await visit("/guides/controls-hotkeys/");
      await get(".binding-tools input").fill("shield");
      const rows=await get(".prose table tbody tr:visible").count();
      assert(rows>0 && rows<21,"hotkeys filter");
      await get(".binding-tools button").click();
      assert.equal(await get(".prose table tbody tr:visible").count(),21);
      await visit("/#wage-planner");
      assert.equal(await get('[data-kpi="daily"]').innerText(),"66");
      await get('[data-mode-tab="hud_daily_pay"]').click();
      await get("#search-page").fill("recruit knight");
      await get("main .finder-result").first().click();
      await page.waitForURL("**/#how-to-recruit-knights");
      assert(await get("#how-to-recruit-knights").isVisible());
      for(const name of ["view_search_results","card_click","calculator_use","answer_arrival"]) {
        assert(events.some(e=>e.name===name),name+" not seen: "+JSON.stringify(events));
      }
      assert(events.some(e=>e.name==="answer_arrival" && e.params.item_id==="how-to-recruit-knights"));
      assert(events.some(e=>e.params.search_term==="recruit knight" && e.params.result_count>0));
    }
    assert.deepEqual(errors,[]);
    console.log({width,javaScriptEnabled,events:[...new Set(events.map(e=>e.name))],errors});
    await page.close();
  }
} finally {await browser.close()}
