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
  const hud = page.locator('[data-mode-tab="hud_daily_pay"]');
  await hud.click();
  const pay = page.locator('[data-daily-pay]');
  const troops = page.locator('[data-troop-count]');
  await pay.fill('95');
  await troops.fill('43');
  await page.locator('[data-reset]').click();
  assert.equal(await storage(), null);
  await hud.click();
  assert.equal(await pay.inputValue(), '18');
  assert.equal(await troops.inputValue(), '15');
  console.log('Reset cleared storage and restored HUD defaults');
} finally {
  await browser.close();
}
