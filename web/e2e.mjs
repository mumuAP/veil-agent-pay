import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
let browser;
try {
  const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/veil-agent-pay/';
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'chrome' : undefined, headless: true });
  const page = await browser.newPage();
  const faults = [];
  page.on('pageerror', (e) => faults.push(e.name));
  await page.route('**/*', (r) => {
    if (r.request().url().startsWith(url)) return r.continue();
    faults.push('external');
    return r.abort();
  });
  await page.goto(url + '?mode=sandbox&demo=auto&speed=fast');
  await page.getByText('SIMULATED SANDBOX (NO ON-CHAIN TX)').waitFor();
  for (let i = 1; i < 13; i++) await page.getByTestId('sim-next').click();
  await page.getByText('Settlement complete', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => typeof window.veilDemo), 'undefined');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url + '?v=3&mode=sandbox&demo=auto');
  await page.getByText('SIMULATED VAULT (NO ON-CHAIN TX)').waitFor();
  await page.getByText('Process next', { exact: true }).click();
  await page.getByText('100 paid', { exact: true }).waitFor();
  await page.getByText('Run all', { exact: true }).click();
  assert.equal(await page.getByText('0 paid', { exact: true }).count(), 2);
  await page.getByText('290', { exact: true }).waitFor();
  await page.getByLabel('Daily limit').press('Home');
  assert.equal(await page.getByText('0 paid', { exact: true }).count(), 5);
  await page.getByText('Reset', { exact: true }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.equal(await page.evaluate(() => typeof window.veilDemo), 'undefined');
  assert.deepEqual(faults, []);
  console.log('PASS v2 and v3 simulated paths, zero external requests');
} finally {
  await browser?.close();
  await server.close();
}
