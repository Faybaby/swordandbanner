// Run against the built site: node tests/payroll.mjs http://localhost:4321
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  page.setDefaultTimeout(30000);
  await page.goto(process.argv[2] || 'http://localhost:4321/', {waitUntil: 'domcontentloaded'});
  const mult = page.locator('[data-pay-mult]');
  const storage = () => page.evaluate(() => JSON.parse(localStorage.getItem('sword-banner-payroll-calc-v2')));
  const daily = () => page.locator('[data-kpi="daily"]').innerText();
  const baseline = Number(await daily());
  assert.equal(baseline, 66);
  const trial = page.locator('[data-try-map]');
  const hud = page.locator('[data-mode-tab="hud_daily_pay"]');
  const pay = page.locator('[data-daily-pay]');
  const troops = page.locator('[data-troop-count]');
  const focused = locator => locator.evaluate(el => document.activeElement === el);
  const tier = page.locator('[data-mode-tab=tier_estimate]');
  const map = page.locator('[data-screen=map]');
  assert(await map.isHidden());
  const checkTotals = async (reserve, spendable) => {
    for (const [key, expected] of Object.entries({daily:66, troops:42, days:53, reserve, spendable})) {
      assert.equal(await page.locator(`[data-kpi="${key}"]`).innerText(), String(expected));
    }
    assert.equal(await page.locator('[data-brief=spendable]').innerText(), String(spendable));
  };
  await checkTotals('990', '260');
  await page.locator('[data-reserve-preset="20"]').click();
  await checkTotals('1,320', '-70');
  await page.locator('[data-reserve-preset="15"]').click();
  await checkTotals('990', '260');
  console.log('Reserve 15 → 20 → 15 days updates live totals and mobile summary');
  await hud.click();
  assert(await map.isVisible());
  const checkBar = async root => {
    const bar = root.locator('.map-resources');
    assert.equal((await bar.innerText()).replace(/\s/g,''), 'Silver524Men15/30Food11dPay16/d');
    const icons = await bar.locator('[data-art]').evaluateAll(items => items.map(icon =>
      getComputedStyle(icon).backgroundImage !== 'none' && icon.dataset.art));
    assert.deepEqual(icons,['silver','company','bread','wages']);
  };
  const checkArmy = async root => {
    const panel = root.locator('.army-panel');
    const tabs = panel.locator('[data-art]');
    assert.deepEqual(await tabs.evaluateAll(nodes => nodes.map(node => node.dataset.art)),
      ['helm','coffer','pennant','charter','cup','tome']);
    assert.equal(new Set(await tabs.evaluateAll(nodes =>
      nodes.map(node => getComputedStyle(node).backgroundPositionX))).size, 6);
    const stats = await panel.locator('.army-stats').innerText();
    assert.equal(stats.replace(/\s/g,''), 'Troops31/87Wages56/dayLoadLight(48%)');
  };
  const firstPlan = await storage();
  for (const screen of ['army','map']) {
    const zoom = page.locator(`[data-screen=${screen}] .pay-zoom`);
    const checkPanel = screen === 'army' ? checkArmy : checkBar;
    await checkPanel(zoom);
    assert.equal(await zoom.locator('img').count(), 0);
    await zoom.click();
    const dialog = page.locator('.pay-image[open]');
    await dialog.waitFor();
    await checkPanel(dialog);
    assert.equal(await dialog.locator('img').count(), 1);
    await dialog.evaluate(async el => Promise.all([...el.querySelectorAll('img')].map(img => img.decode())));
    assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
    if (screen === 'army') await dialog.locator('button').click();
    else await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    assert(await focused(zoom));
  }
  await trial.click();
  assert(await focused(trial));
  assert.equal(await hud.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('[data-current-silver]').inputValue(), '524');
  assert.equal(await page.locator('[data-planned-costs]').inputValue(), '0');
  assert.equal(await page.locator('[data-reserve-days]').inputValue(), '15');
  assert.equal(await page.locator('[data-food-units]').inputValue(), '');
  for (const [key, expected] of Object.entries({daily:16, troops:15, days:32, reserve:240, spendable:284, food:'n/a'})) {
    assert.equal(await page.locator(`[data-kpi="${key}"]`).innerText(), String(expected));
  }
  await tier.click();
  assert(await trial.isVisible());
  await trial.click();
  assert.deepEqual(await storage(), firstPlan);
  assert.equal(await hud.getAttribute('aria-pressed'), 'true');
  await tier.click();
  assert(await map.isHidden());
  assert.equal(Number(await daily()), baseline);
  assert.equal(await page.locator('#wage-planner #tool [data-payroll-calculator]').count(), 1);
  assert.equal(await page.locator('#wage-planner .planner-links a').count(), 5);
  assert.match(await page.locator('.tool-notice').textContent(), /Payroll reserve = daily payroll × reserve days/);
  assert(await page.locator('#ledger [data-ledger-filter]').isHidden());
  assert.equal(await page.locator('#ledger [data-ledger-row]:visible').count(), 0);
  assert(await page.locator('[data-screen=army]').isVisible());
  console.log('Verified map example, food days vs units, image zoom and keyboard focus');
  await mult.locator('xpath=ancestor::details/summary').click();
  for (const value of ['2', '10', 'reload']) {
    if (value === 'reload') await page.reload({waitUntil: 'domcontentloaded'});
    else await mult.fill(value);
    const pay = Number(await daily());
    const stored = Number((await storage()).pay_level_mult);
    console.log({value, effective: pay / baseline, stored, pay});
    assert.equal(stored, 2);
    assert.equal(pay, 132);
    if (value === 'reload') assert.equal(await mult.inputValue(), '2');
  }
  await page.locator('[data-open-hud]').click();
  assert(await focused(pay));
  await pay.fill('95');
  await troops.fill('43');
  const saved = await storage();
  await trial.click();
  await pay.fill('26');
  await page.locator('[data-reset]').click();
  assert.deepEqual(await storage(), saved);
  await trial.click();
  assert.equal(await pay.inputValue(), '95');
  assert.equal(await troops.inputValue(), '43');
  assert.equal(await mult.inputValue(), '2');
  assert.deepEqual(await storage(), saved);
  await trial.click();
  await page.locator('[data-open-hud]').click();
  assert(await focused(pay));
  assert.equal(await pay.inputValue(), '95');
  await trial.click();
  await page.reload({waitUntil: 'domcontentloaded'});
  assert.equal(await daily(), '95');
  assert.deepEqual(await storage(), saved);
  console.log('Edits, reset and reload during preview preserve the saved warband');
  await page.locator('[data-reset]').click();
  assert.equal(await storage(), null);
  await hud.click();
  assert.equal(await pay.inputValue(), '18');
  assert.equal(await troops.inputValue(), '15');
  console.log('Reset cleared storage and restored HUD defaults');

  await tier.click();
  const portraits = page.locator('.tier-table .tier-icon');
  const art = await portraits.evaluateAll(icons => icons.map(el => ({
    name: el.dataset.art, offset: getComputedStyle(el).backgroundPositionX, width: el.offsetWidth,
  })));
  assert.equal(art.length, 5);
  assert.equal(new Set(art.map(r => r.offset)).size, 5);
  assert(art.every(r => r.width >= 32));
  const images = await page.locator('.pay-art').evaluateAll(async icons => {
    const urls = new Set(icons.map(el => getComputedStyle(el).backgroundImage.match(/url\("(.+?)"\)/)?.[1]));
    return Promise.all([...urls].map(async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image.naturalWidth / image.naturalHeight;
    }));
  });
  assert.deepEqual(images.sort((a,b) => a-b), [5, 25]);
  const silver = page.locator('[data-current-silver]');
  for (const [amount, state] of [[66 * 14, 'warning'], [66 * 15, 'caution'], [66 * 30, 'safe']]) {
    await silver.fill(String(amount));
    assert.equal(await page.locator('[data-status]').getAttribute('data-level'), state);
    assert.equal(await page.locator('.status-pill .pay-art:visible').getAttribute('data-art'), state);
  }
  for (let n=1; n<=5; n++) {
    const increase = page.locator(`[data-step-for=tier${n}][data-step="1"]`);
    const decrease = page.locator(`[data-step-for=tier${n}][data-step="-1"]`);
    await increase.press('Enter');
    assert.equal(Number(await daily()), baseline + [0.75,1.5,2.25,4.5,7.5][n-1]);
    await decrease.click();
    assert.equal(Number(await daily()), baseline);
  }
  console.log('Verified rank portraits, resource strips, stepper wages and warning badges');

  await page.locator('#ledger .ledger-rates > summary').click();
  const ledgerSources = () => page.locator('[data-ledger-row] td:last-child a').evaluateAll(links =>
    links.map(link => link.getAttribute('href')));
  const homeSources = await ledgerSources();
  assert.equal(homeSources.length, 10);
  assert(homeSources.every(path => /^\/guides\/[a-z-]+\/#[a-z0-9-]+$/.test(path)));
  await page.locator('#ledger [data-ledger-filter]').fill('tier 3');
  assert.equal(await page.locator('#ledger [data-ledger-row]:visible').count(), 1);
  await page.locator('#ledger [data-ledger-filter]').fill('');
  assert.equal(await page.locator('#ledger [data-ledger-row]:visible').count(), 10);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('#ledger .ledger-rates > summary').click();
  await page.locator('#ledger a[href$="/guides/troop-pay-payroll-reserve/#ledger"]').click();
  await page.waitForURL('**/guides/troop-pay-payroll-reserve/#ledger');
  const filter = page.locator('[data-ledger-filter]');
  await filter.waitFor();
  assert.deepEqual(await ledgerSources(), homeSources);
  const rates = page.locator('[data-ledger-row]:visible');
  assert.equal(await rates.count(), 10);
  assert.deepEqual(await page.locator('.ledger-table .tier-icon').evaluateAll(icons =>
    icons.map(el => el.dataset.art)), art.map(r => r.name));
  await filter.fill('tier 3');
  assert.equal(await rates.count(), 1);
  await filter.fill('no-such-troop');
  assert.equal(await rates.count(), 0);
  await page.locator('.ledger-empty button').click();
  assert.equal(await rates.count(), 10);
  assert(await focused(filter));
  console.log('Verified the compact home ledger, guide ledger, 10 source links, icons, filters and clear');
} finally {
  await browser.close();
}
