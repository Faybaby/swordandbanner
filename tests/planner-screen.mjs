// Serve dist first. Use an actual wheel gesture and the public day/night button.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const base = new URL(process.argv[2] || "http://127.0.0.1:4321/");
assert(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname));
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  const page = await browser.newPage({viewport:{width:1440,height:810},reducedMotion:"no-preference"});
  page.setDefaultTimeout(30000);
  await page.route("**/*", r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  const find = s => page.locator(s);
  await page.goto(base.href);
  await page.evaluate(()=>document.fonts.ready);
  const gap = () => page.evaluate(()=>document.querySelector("#tool").getBoundingClientRect().y -
    document.querySelector(".site-header").getBoundingClientRect().bottom);
  await page.mouse.move(650,490);
  await page.mouse.wheel(0, (await gap())-96);
  await page.waitForFunction(()=>Math.abs(document.querySelector("#tool").getBoundingClientRect().y -
    document.querySelector(".site-header").getBoundingClientRect().bottom)<1);
  const atRest = await find("#tool").boundingBox();
  assert(Math.abs(atRest.y+atRest.height-810)<1);
  await page.mouse.wheel(0,80);
  await page.waitForTimeout(500);
  assert((await gap()) < -70, "Scrolling away must not pull the user back");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.mouse.wheel(0,-44);
  await page.waitForTimeout(500);
  assert((await gap()) < -30 && (await gap()) > -45, "Reduced motion must disable automatic alignment");
  console.log("Approach, full-height alignment, departure and reduced motion passed");

  await find("#map-hud").click();
  const palette = async () => page.evaluate(() => {
    const frame = selector => {
      const {backgroundImage, backgroundColor, color, borderColor, outlineColor} = getComputedStyle(document.querySelector(selector));
      return {backgroundImage, backgroundColor, color, borderColor, outlineColor};
    };
    return {
      map:frame(".map-resources"),army:frame(".army-panel"),tally:frame(".lead-tally"),
      summary:frame(".pay-snapshot"),
      selection: getComputedStyle(document.querySelector(".army-tabs > span")).backgroundColor,
      stat:getComputedStyle(document.querySelector(".army-stats b")).color,
      amount:getComputedStyle(document.querySelector(".lead-tally .kpi-value")).color,
      divider:getComputedStyle(document.querySelector(".map-resources > span + span")).borderLeftColor,
    };
  });
  const theme = () => find("html").getAttribute("data-theme");
  const toggle = () => find(".theme-toggle-header").click();
  const original = await theme();
  const themes = {};
  for(let i=0;i<2;i++){
    const current=await theme();
    const colors=themes[current]=await palette();
    assert.deepEqual(colors.map, colors.army);
    assert.deepEqual(colors.map, colors.tally);
    for (const key of ["backgroundImage","backgroundColor","color"]) assert.equal(colors.summary[key], colors.map[key]);
    if (current === "light") {
      const paper = await find("#start .card").first().evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.equal(colors.army.backgroundImage, "none");
      assert.equal(colors.army.backgroundColor, paper);
      assert.equal(await find(".army-stats").evaluate(el=>getComputedStyle(el).backgroundColor), paper);
    }
    for (const type of ["army","map"]) {
      await find('[data-screen='+type+'] .pay-zoom').click();
      const large = find("dialog[open] .pay-frame");
      await large.waitFor();
      assert.equal(await large.evaluate(el=>getComputedStyle(el).backgroundImage), colors[type].backgroundImage);
      assert.equal(await large.evaluate(el=>getComputedStyle(el).backgroundColor), colors[type].backgroundColor);
      await page.keyboard.press("Escape");
      await large.waitFor({state:"detached"});
    }
    await toggle();
  }
  assert.equal(await theme(),original);
  for (const key in themes.light) assert.notDeepEqual(themes.light[key],themes.dark[key],key);
  assert.equal(await find('[data-kpi="daily"]').innerText(),"18");
  assert.deepEqual(errors,[]);
  console.log("Map, payroll, mobile summary, army, enlarged panels and theme switching passed");
} finally { await browser.close(); }
