import { expect, test, type Request } from '@playwright/test';
import { DEMO_PATH, inquiry, openDemo } from './helpers';

const SAMPLE = {
  settlement: 'Zalaegerszeg-Teszt',
  phone: '+36 30 987 6543',
  email: 'adatvedelem-teszt@pelda.hu',
};

function leaks(request: Request): boolean {
  const haystack = `${request.url()} ${request.postData() ?? ''}`;
  return Object.values(SAMPLE).some(
    (value) => haystack.includes(value) || haystack.includes(encodeURIComponent(value)),
  );
}

test.describe('adatvédelem', () => {
  test('a telefonos és e-mailes út nem küld adatot, nem ír URL-be és tartós tárolóba', async ({ page }) => {
    const requests: Request[] = [];
    page.on('request', (request) => requests.push(request));

    await openDemo(page);
    const startUrl = page.url();
    const f = inquiry(page);

    await f.mainCta.click();
    await f.service.selectOption('Használt sütőolaj elszállítása');
    await f.settlement.fill(SAMPLE.settlement);
    await f.phoneRadio.check();
    await f.phone.fill(SAMPLE.phone);
    await f.phone.press('Enter');
    await expect(f.previewTitle).toBeFocused();
    await f.editButton.click();
    await f.emailRadio.check();
    await f.email.fill(SAMPLE.email);
    await f.submit.click();
    await expect(f.previewTitle).toBeFocused();
    await f.foodWasteCta.click();
    await f.submit.click();
    await expect(f.previewTitle).toBeFocused();

    expect(page.url()).toBe(startUrl);
    expect(page.url()).not.toContain('?');
    expect(requests.filter(leaks).map((request) => request.url())).toEqual([]);
    expect(requests.filter((request) => request.method() !== 'GET').map((r) => r.url())).toEqual([]);
    expect(requests.filter((request) => request.resourceType() === 'document')).toHaveLength(1);
    expect(requests.filter((request) => !request.url().startsWith(new URL(startUrl).origin))).toEqual([]);

    const storage = await page.evaluate(async () => ({
      local: localStorage.length,
      session: sessionStorage.length,
      cookie: document.cookie,
      indexedDb: (await indexedDB.databases()).length,
      caches: (await caches.keys()).length,
    }));
    expect(storage).toEqual({ local: 0, session: 0, cookie: '', indexedDb: 0, caches: 0 });
  });

  test('újratöltés után nem marad meg az adat (csak memóriában él)', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Zsírfogótisztítás');
    await f.settlement.fill(SAMPLE.settlement);
    await page.reload();
    await expect(page.locator('#inquiry-form')).toHaveAttribute('data-ready', 'true');
    await expect(f.service).toHaveValue('');
    await expect(f.settlement).toHaveValue('');
  });

  test('a CSP tiltja a hálózati kéréseket és az űrlapküldést', async ({ page }) => {
    await openDemo(page);
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("form-action 'none'");
    const fetchBlocked = await page.evaluate(async () => {
      try {
        await fetch('/neptun-olaj/?probe=1');
        return false;
      } catch {
        return true;
      }
    });
    expect(fetchBlocked).toBe(true);
  });

  test('inicializálás előtt sem kattintás, sem Enter nem küld adatot', async ({ page }) => {
    // A szkript betöltését elvágjuk: így az oldal az inicializálás előtti állapotban marad.
    await page.route('**/*.js', (route) => route.abort());
    const documents: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'document') documents.push(request.url());
    });

    await page.goto(DEMO_PATH);
    const startUrl = page.url();
    const f = inquiry(page);
    await expect(f.submit).toBeDisabled();

    await f.settlement.fill(SAMPLE.settlement);
    await f.settlement.press('Enter');
    await f.submit.click({ force: true });
    await f.phoneRadio.check();
    await f.phoneRadio.press('Enter');

    await expect(page).toHaveURL(startUrl);
    expect(documents).toHaveLength(1);
    await expect(f.previewPanel).toBeHidden();
  });
});

test.describe('JavaScript nélkül', () => {
  test.use({ javaScriptEnabled: false });

  test('az űrlap nem küld és nem navigál', async ({ page }) => {
    const documents: string[] = [];
    page.on('request', (request) => {
      if (request.resourceType() === 'document') documents.push(request.url());
    });
    await page.goto(DEMO_PATH);
    const startUrl = page.url();
    const f = inquiry(page);
    await expect(f.submit).toBeDisabled();
    await f.settlement.fill(SAMPLE.settlement);
    await f.settlement.press('Enter');
    await expect(page).toHaveURL(startUrl);
    expect(documents).toHaveLength(1);
    // A Chromium JS-tiltás mellett is szkriptes módban értelmezi a <noscript>-et, ezért csak a jelenlétét nézzük.
    await expect(page.locator('noscript')).toHaveCount(1);
  });
});
