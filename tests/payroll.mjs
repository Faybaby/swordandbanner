// Run against the built site: node tests/payroll.mjs http://localhost:4321
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  page.setDefaultTimeout(5000);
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
  for (const screen of ['army','map']) {
    const zoom = page.locator(`[data-screen=${screen}] .pay-zoom`);
    await zoom.click();
    const dialog = page.locator('.pay-image[open]');
    await dialog.waitFor();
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
  await trial.click();
  assert.equal(await storage(), null);
  assert.equal(Number(await daily()), baseline);
  const filter = page.locator('[data-ledger-filter]');
  await filter.fill('tier 3');
  assert.equal(await page.locator('[data-ledger-row]:visible').count(), 1);
  assert(await page.locator('[data-screen=army]').isHidden());
  await filter.fill('');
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
} finally {
  await browser.close();
}
