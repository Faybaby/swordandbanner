// Serve dist locally, then run CHROME_PATH=/path/to/chromium node tests/theme.mjs http://127.0.0.1:4321/
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = new URL(process.argv[2] || "http://127.0.0.1:4321/");
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  for (const width of [375,1280,360,820]) {
    const mobile = width < 600;
    const page = await browser.newPage({
      viewport:{width,height:mobile ? 812 : 860},
      colorScheme:"dark", hasTouch:mobile, isMobile:mobile,
      reducedMotion:width===1280 ? "no-preference" : "reduce"
    });
    const errors=[];
    page.on("pageerror", e=>errors.push(e.message));
    await page.route("**/*", r=>new URL(r.request().url()).origin===base.origin ? r.continue() : r.abort());
    const open = async path=>{
      const res=await page.goto(new URL(path,base).href);
      assert.equal(res.status(),200);
    };
    const check = async mode=>{
      await page.waitForFunction(t=>document.documentElement.dataset.theme===t,mode);
      const dark=mode==="dark";
      assert.equal(await page.locator("[data-theme-toggle]").first().getAttribute("aria-pressed"),String(dark));
      assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),mode);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const palette=await page.evaluate(()=>{
        const colors={};
        for (const selector of [".site-header",".campaign",".field-links a","#answers .finder-form",".reading-topbar",".capacity-strip"]) {
          const el=document.querySelector(selector);
          if(el) colors[selector]=getComputedStyle(el).backgroundColor;
        }
        return colors;
      });
      for(const [selector,color] of Object.entries(palette)){
        const [r,g,b]=color.match(/[\d.]+/g).map(value=>Number(value)*(color.startsWith("color(srgb") ? 255 : 1));
        // The entry cards and mobile banner keep light text over photos in both themes.
        const darkSurface = dark || selector===".field-links a" || (width<=760 && selector===".campaign");
        assert(darkSurface ? Math.max(r,g,b)<100 : Math.min(r,g,b)>160,selector+" "+mode+" "+color);
      }
      return page.locator('meta[name="theme-color"]').getAttribute("content");
    };
    const toggle = async()=>{
      if (!await page.locator("[data-theme-toggle]:visible").count()) await page.locator(".nav-mobile-toggle").click();
      await page.locator("[data-theme-toggle]:visible").first().click();
    };
    await open("/");
    const night=await check("dark");
    const capture=async mode=>{
      if(!process.env.SCREEN_DIR) return;
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:process.env.SCREEN_DIR+"/"+width+"-"+mode+".png"});
    };
    await capture("dark");
    await page.emulateMedia({colorScheme:"light"});
    assert.notEqual(night,await check("light"));
    await capture("light");
    await toggle();
    await check("dark");
    await page.reload();
    await check("dark");
    if(width===375 || width===1280){
      await open("/wiki/");
      await check("dark");
      await toggle();
      await check("light");
      await page.emulateMedia({colorScheme:"dark"});
      await check("light");
      for(const path of ["/faq/","/guides/garrison-limits/","/read/"]) {
        await open(path);
        await check("light");
      }
      await toggle();
      await check("dark");
      await open("/");
      await check("dark");
    }
    assert.deepEqual(errors,[]);
    console.log(width,"system, manual override, reload and palette passed");
    await page.close();
  }
} finally { await browser.close(); }
