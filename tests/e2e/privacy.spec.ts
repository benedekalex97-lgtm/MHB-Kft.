import { expect, test } from '@playwright/test';
import { PAGES, fillValid, mockApi, openForm } from './helpers';

test('minden oldal csak a saját eredetéről tölt be, süti nélkül', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const foreign: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol !== 'data:' && url.origin !== origin) foreign.push(request.url());
  });
  for (const path of PAGES) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(foreign).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

test('a CSP csak a saját végpontra enged küldést, űrlapnavigációt nem', async ({ page }) => {
  await page.goto('/');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("connect-src 'self'");
  expect(csp).toContain("form-action 'none'");
  expect(csp).toContain("script-src 'self'");
});

test('küldéskor az adat csak a kérés törzsébe kerül: se címsor, se tároló', async ({ page }) => {
  const requests = await mockApi(page);
  const others: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET' && !request.url().endsWith('/api/megkereses')) others.push(request.url());
  });
  await openForm(page);
  await fillValid(page, 'email');
  await page.click('#submit-button');
  await expect(page.locator('#inquiry-sent')).toBeVisible();

  expect(requests).toHaveLength(1);
  expect(requests[0]!.url()).not.toContain('elek');
  expect(others).toEqual([]);
  expect(page.url()).not.toMatch(/elek|Teszt|Buda/);
  const stored = await page.evaluate(() => [localStorage.length, sessionStorage.length]);
  expect(stored).toEqual([0, 0]);
});

test('a felhasználói adat szövegként jelenik meg, nem HTML-ként', async ({ page }) => {
  await mockApi(page);
  await openForm(page);
  await fillValid(page);
  await page.fill('#nev', '<img src=x onerror=alert(1)>');
  await page.click('#submit-button');
  await expect(page.locator('#sent-summary')).toContainText('<img src=x onerror=alert(1)>');
  await expect(page.locator('#sent-summary img')).toHaveCount(0);
});
