import { expect, type Page, type Request } from '@playwright/test';

export const PAGES = ['/', '/etelmaradek-elszallitas/', '/adatkezeles/', '/impresszum/', '/404.html'] as const;

export const API = '**/api/megkereses';

/** Az API válaszának helyettesítése; a beérkezett kéréseket gyűjti. */
export async function mockApi(page: Page, status = 200, body: unknown = { ok: true }): Promise<Request[]> {
  const requests: Request[] = [];
  await page.route(API, async (route) => {
    requests.push(route.request());
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
  return requests;
}

export async function openForm(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(page.locator('#submit-button')).toBeEnabled();
}

export async function fillValid(page: Page, channel: 'phone' | 'email' = 'phone'): Promise<void> {
  await page.selectOption('#szolgaltatas', 'Zsírfogótisztítás');
  await page.fill('#telepules', 'Budaörs');
  await page.fill('#nev', 'Teszt Elek');
  await page.fill('#vendeglatohely', 'Sarok Pizzéria');
  if (channel === 'phone') {
    await page.check('#valaszmod-telefon');
    await page.fill('#telefon', '+36 30 123 4567');
  } else {
    await page.check('#valaszmod-email');
    await page.fill('#email', 'elek@pelda.hu');
  }
  await page.fill('#megjegyzes', 'Havonta egyszer.');
  await page.check('#adatkezeles');
}
