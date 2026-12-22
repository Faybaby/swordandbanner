// Build first. CHROME_PATH=/usr/bin/chromium node tests/home-layout.mjs
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import {existsSync} from "node:fs";
import {resolve, sep} from "node:path";

const dir = resolve("dist");
const host = "http://localhost";
const shots = process.env.SCREEN_DIR;
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  const page = await browser.newPage({reducedMotion:"reduce", viewport:{width:393,height:680}});
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    const path = resolve(dir, "." + url.pathname, url.pathname.endsWith("/") ? "index.html" : "");
    if (url.origin !== host || !path.startsWith(dir + sep) || !existsSync(path)) return route.abort();
    return route.fulfill({path});
  });
  await page.goto(host + "/");
  await page.evaluate(()=>document.fonts.ready);
  const sizes = [
    [320,568],[359,640],[360,640],[375,667],[375,768],[375,769],[375,812],[390,844],[393,680],
    [430,932],[540,720],[541,720],[667,840],[760,845],[761,845],[768,1024],
    [820,900],[920,768],[1024,768],[1080,720],[1280,800],[1440,900]
  ];
  const failures = [];
  for (const mode of ["light","dark"]) {
    await page.emulateMedia({colorScheme:mode});
    await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,mode);
    for (const [width,height] of sizes) {
      await page.setViewportSize({width,height});
      await page.waitForFunction(w=>{
        const hero = document.querySelector(".campaign img");
        return hero.complete && hero.naturalWidth === (w<=540 ? 864 : 1438);
      },width);
      const metrics = await page.evaluate(async ()=>{
        const get = selector => document.querySelector(selector);
        const box = selector => get(selector).getBoundingClientRect();
        scrollTo(0,0);
        await Promise.all([...document.querySelectorAll(".field-links img,.campaign img")].map(el=>el.decode()));
        const hero = box(".campaign");
        const art = box(".campaign img");
        const fade = getComputedStyle(get(".campaign picture"),"::after");
        const actions = box(".campaign-actions");
        const border = parseFloat(getComputedStyle(get(".campaign")).borderBottomWidth);
        const fullPhoto = innerWidth>760 || (
          Math.abs(art.top-hero.top)<1 && Math.abs(art.width-hero.width)<1 &&
          Math.abs(art.bottom-(hero.bottom-border))<1 &&
          fade.backgroundImage.includes("linear-gradient") && Math.abs(parseFloat(fade.height)-art.height)<1 &&
          box(".campaign-deck").height>0 && box(".campaign-deck").bottom<actions.top &&
          box(".campaign-actions .btn").top===box(".campaign-link").top &&
          parseFloat(getComputedStyle(get(".campaign picture")).borderBottomWidth)===0
        );
        const badge = getComputedStyle(get(".campaign"),"::after");
        // A square rotated 45 degrees extends beyond its width. Include the outer gold rule.
        const outerRadius = (parseFloat(badge.width) / 2 + 4) * Math.SQRT2;
        const center = hero.bottom - border - parseFloat(badge.bottom);
        const actionGap = center - outerRadius - actions.bottom - 3;
        const headingGap = box("#find-heading").top - center - outerRadius;
        const search = box("#search-page");
        const clear = box("#answers .finder-form").bottom <= innerHeight && [.1,.5,.9].every(f=>document.elementFromPoint(search.x+search.width*f,search.y+search.height/2)===get("#search-page"));
        const links = [...document.querySelectorAll(".field-links a")];
        const photos = links.length===3 && links.every(link=>{
          const image = link.querySelector("img").getBoundingClientRect();
          const text = link.querySelector("span").getBoundingClientRect();
          const arrow = link.querySelector("svg").getBoundingClientRect();
          const shade = getComputedStyle(link,"::before");
          return Math.abs(image.width-link.clientWidth)<1 && Math.abs(image.height-link.clientHeight)<1 &&
            shade.backgroundImage.includes("linear-gradient") && Math.abs(parseFloat(shade.width)-image.width)<1 &&
            Math.abs(parseFloat(shade.height)-image.height)<1 && text.left>=image.left && text.right<arrow.left &&
            arrow.right<=image.right && text.top>=image.top && text.bottom<=image.bottom &&
            link.scrollWidth<=link.clientWidth;
        });
        const chips = [...document.querySelectorAll("#answers [data-query]")];
        const rows = chips.every(chip=>{
          const line = chip.querySelector("span");
          return line.offsetHeight <= parseFloat(getComputedStyle(chip).lineHeight)+1 && (innerWidth>760 || chip.offsetHeight>=44);
        });
        return {actionGap:Math.floor(actionGap), headingGap:Math.floor(headingGap),
          clear, fits:document.documentElement.scrollWidth <= innerWidth,
          photos, fullPhoto,
          twoRows:innerWidth!==393 || innerHeight!==680 || chips[3].getBoundingClientRect().bottom<=innerHeight,
          chips:chips.length===6 && rows};
      });
      if(shots && [393,1280,320,820].includes(width)) {
        await page.screenshot({fullPage:true,path:shots+"/"+width+"-"+mode+".png",clip:{x:0,y:0,width,height:width<500 ? 1410 : 1020}});
      }
      const {actionGap,headingGap,...checks} = metrics;
      if (actionGap<(width<=760 ? 20 : 14) || headingGap<14 || Object.values(checks).includes(false)) failures.push({width,height,mode,...metrics});
      console.log(mode,width,actionGap,headingGap,JSON.stringify(checks));
    }
  }
  assert.deepEqual(failures,[]);
} finally { await browser.close(); }
