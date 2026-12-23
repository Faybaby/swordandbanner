// Smoke tests for the live controls. Serve dist locally, then run:
// CHROME_PATH=/path/to/chrome node tests/field-guide.mjs http://127.0.0.1:4321/
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const base=new URL(process.argv[2] || 'http://127.0.0.1:4321/');
assert(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try {
  for (const [width,height] of [[320,650],[390,844],[667,840],[690,845],[844,390],[920,768],[1080,780],[1280,720],[1440,900]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(60000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    const one=selector=>page.locator(selector).first();
    await page.goto(base.href);
    assert.equal(await page.locator('#start li a').count(),3);
    const questions=page.locator('#faq summary');
    assert.equal(await questions.count(),5);
    assert.equal(await page.locator('#updates a[href^="https://store.steampowered.com/news/app/4574370/view/"]').count(),3);
    await page.evaluate(()=>document.fonts.ready);
    const order=['.campaign','#answers','#tool','.field-links','#start','.browse-wiki','#library','#ledger','#videos','.field-notes','#updates'];
    const sections=await page.locator(order.join(',')).evaluateAll((nodes,selectors)=>
      nodes.map(node=>selectors.find(selector=>node.matches(selector))),order);
    assert.deepEqual(sections,order);
    const banner=await one('.campaign').boundingBox();
    const gap=(await one('#answers').boundingBox()).y-banner.y-banner.height;
    assert(gap>=-1 && gap<=80,'Search should immediately follow the banner');
    if (height>480) {
      const search=one('#answers #search-page');
      assert(await search.isVisible());
      assert(await search.evaluate(input=>{
        const r=input.getBoundingClientRect();
        return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth &&
          [.1,.5,.9].every(x=>document.elementFromPoint(r.left+r.width*x,r.top+r.height/2)===input);
      }),`Search should be visible and unobstructed at first load (${width}×${height})`);
    }
    if(width>=920) {
      for (const selector of ['#start section','.tool-panel']) {
        const rects=await page.locator(selector).evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
        assert.equal(rects.length,2);
        const [left,right]=rects;
        for (const key of ['top','bottom','width']) assert(Math.abs(left[key]-right[key])<1,selector+' '+key);
        if (selector==='.tool-panel') {
          const roster=await one('.tier-table').boundingBox();
          const totals=await one('.lead-tally').boundingBox();
          assert(Math.abs(roster.y-totals.y)<1);
        }
        if (width===1280 && selector==='.tool-panel') {
          await one('.campaign-actions a').click();
          assert((await one('.planner-results').boundingBox()).y+right.height<=height);
        }
      }
    }
    await one('.campaign a[href="#start"]').click();
    assert((await one('#start').boundingBox()).y >= (await one('.site-header').boundingBox()).height - 1);
    await questions.first().click();
    assert(await one('#faq p').isVisible());
    await questions.nth(1).click();
    assert(await one('#faq p').isHidden());
    assert.equal(await page.locator('#faq details[open]').count(),1);
    await questions.nth(1).click();
    await page.evaluate(()=>scrollTo(0,0));
    assert(await one('.campaign a[href="#start"]').isVisible());
    const headings=await page.locator('main h2.section-heading').evaluateAll(nodes=>nodes.map(el=>{
      const css=getComputedStyle(el);
      return [css.fontFamily,css.fontSize,css.fontWeight,css.lineHeight,css.letterSpacing];
    }));
    assert.equal(headings.length,7);
    for (const heading of headings) assert.deepEqual(heading,headings[0]);
    assert.equal(await page.locator('#library .guide-card').count(),14);
    const cards=page.locator('#library .guide-card:visible');
    assert.equal(await cards.count(),3);
    if(width>=690) assert.equal(new Set(await cards.evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().y))).size,1);
    else assert((await one('#library .guide-card-thumb').boundingBox()).width < width/2);
    assert(await cards.locator('.guide-card-excerpt').evaluateAll(nodes=>nodes.every(n=>n.scrollHeight<=n.clientHeight)));
    const more=page.locator('#library .text-link-arrow');
    assert.equal(await more.evaluate(a=>a.href),new URL('guides/',base).href);
    assert.match(await more.innerText(),/More guides/);
    const expand=one('#library .more-guides summary');
    await expand.click();
    assert.equal(await cards.count(),14);
    assert.equal(new Set(await cards.locator('.guide-card-title a').evaluateAll(links=>links.map(a=>a.href))).size,14);
    await expand.click();
    await page.evaluate(()=>scrollTo(0,0));
    await one('#videos').scrollIntoViewIfNeeded();
    const videos=page.locator('#videos a[href*="/watch?"]');
    const links=await videos.evaluateAll(cards=>cards.map(card=>card.href));
    assert.deepEqual(links.map(link=>new URL(link).searchParams.get('v')),['xSYbPoh6yCA','fKeTlLoJf5w','OxG6sH0TXgE']);
    assert.equal(await one('#videos .text-link-arrow').getAttribute('href'),'https://www.youtube.com/@BitrotGames');
    assert.deepEqual(await videos.locator('h3').allTextContents(),['Official trailer','PC demo gameplay','Recruiting, food and wages']);
    assert.deepEqual((await videos.locator('.video-time').allTextContents()).map(t=>t.trim()),['0:51','20:42','42:47']);
    assert(links.every(link=>/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(link)));
    for (const card of await videos.all()) {
      assert.equal(await card.getAttribute('target'),'_blank');
      await card.scrollIntoViewIfNeeded();
      const cover=card.locator('.guide-card-thumb img');
      assert(await cover.isVisible());
      assert(await cover.evaluate(async img=>{
        await img.decode();
        return img.naturalWidth>0 && img.naturalHeight>0;
      }),'Video thumbnail should load after scrolling to the card');
      const badge=card.locator('.guide-card-thumb span');
      assert(await badge.evaluate(el=>{
        const text=document.createRange();
        text.selectNodeContents(el.lastChild);
        return text.getClientRects().length===1 && el.scrollWidth<=el.clientWidth;
      }));
    }
    await page.evaluate(()=>scrollTo(0,0));
    assert.equal(await one('.campaign img').evaluate(el=>el.naturalWidth),width<=540?864:1438);
    assert.equal(await one('.campaign img').evaluate(el=>el.currentSrc.split('/').pop()),width<=540?'hero-field-mobile.webp':'hero-battlefield.webp');
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/images/hero-')).length),1);
    assert(await one('[data-late-wages]').evaluate(el=>el.offsetHeight>=24 && el.closest('label').offsetHeight>=44));
    const menu=one(width<1080?'.nav-mobile':'.nav-dropdown');
    await menu.locator('summary').click();
    assert(await menu.locator('a').first().isVisible());
    await page.keyboard.press('Escape');
    assert(!await menu.locator('a').first().isVisible());
    if(width<690)await one('.find-toggle').click();
    else await page.keyboard.press('/');
    const box=one('.site-header input[type=search]');
    assert(await box.evaluate(el=>document.activeElement===el));
    await box.fill('qzxjy');
    await one('.site-header .search-panel').getByText('No matching',{exact:false}).waitFor();
    await box.press('Escape');
    await one('.site-header dialog').waitFor({state:'hidden'});
    await one('.site-header input[aria-expanded=false]').waitFor({state:'attached'});
    await one('.find-toggle').click();
    await box.fill('recruit');
    await one('.site-header .finder-result').waitFor();
    await box.press('Enter');
    await page.waitForURL(url=>url.pathname==='/guides/recruitment-settlement-specialty/');
    await page.goto(new URL('guides/',base).href);
    assert.equal(await page.locator('.catalog .guide-card').count(),14);
    const filter=one('#catalog-query');
    await filter.fill('garrison');
    const results=page.locator('.catalog .guide-card:visible');
    const filtered=await results.count();
    assert(filtered>=1);
    const selected=results.first().locator('.guide-card-title a');
    const url=await selected.evaluate(a=>a.href);
    await selected.click();
    await page.waitForURL(url);
    await page.goBack();
    assert.equal(await filter.inputValue(),'garrison');
    assert.equal(await results.count(),filtered);
    assert.equal(await selected.evaluate(a=>a.href),url);
    await filter.fill('not-a-real-topic');
    assert.equal(await page.locator('.catalog .guide-card:visible').count(),0);
    await filter.press('Escape');
    assert.equal(await page.locator('.catalog .guide-card:visible').count(),14);
    await page.goto(new URL('guides/troop-pay-payroll-reserve/#what-are-current-human-daily-wages-by-tier',base).href);
    const question=one('#what-are-current-human-daily-wages-by-tier button');
    await question.waitFor();
    assert.equal(await question.getAttribute('aria-expanded'),'true');
    await question.click();
    assert.equal(await question.getAttribute('aria-expanded'),'false');
    await question.click();
    const faqSearch=one('.field-filter input');
    await faqSearch.fill('daily wages');
    await faqSearch.press('Enter');
    const active=one('.field-question:visible button');
    assert(await active.evaluate(el=>el===document.activeElement));
    await active.press('Escape');
    assert.equal(await active.getAttribute('aria-expanded'),'false');
    await faqSearch.press('Escape');
    assert.equal(await faqSearch.inputValue(),'');
    await faqSearch.press('ArrowDown');
    await page.keyboard.press('End');
    assert(await page.locator('.field-question:visible button').last().evaluate(el=>el===document.activeElement));
    const zoom=one('.field-zoom');
    await zoom.click();
    await one('dialog[open]').waitFor();
    await page.keyboard.press('Escape');
    assert(await zoom.evaluate(el=>document.activeElement===el));
    await page.goto(new URL('search/',base).href);
    for(const button of await page.locator('main [data-suggestions] a').all()){
      await button.click();
      await one('main .finder-result').waitFor();
      await one('main input[type=search]').fill('');
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(width+'×'+height+' campaign, menu, keyboard, search, filters, FAQ, zoom and focus passed');
  }
} finally {
  await browser.close();
}
