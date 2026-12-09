import { expect, type Page } from '@playwright/test';

export const DEMO_PATH = '/neptun-olaj/';
export const PHONE_HREF = 'tel:+3612692216';

/** Megnyitja a demót, és megvárja, hogy az űrlap inicializálódjon. */
export async function openDemo(page: Page): Promise<void> {
  await page.goto(DEMO_PATH);
  await expect(page.locator('#inquiry-form')).toHaveAttribute('data-ready', 'true');
}

export function inquiry(page: Page) {
  return {
    sectionTitle: page.getByRole('heading', { level: 2, name: 'Egyeztetés a telephelyről' }),
    service: page.getByLabel('Szolgáltatás', { exact: true }),
    settlement: page.getByLabel('Település', { exact: true }),
    channelGroup: page.getByRole('group', { name: 'Hogyan kér választ?' }),
    phoneRadio: page.getByRole('radio', { name: 'Visszahívást kérek' }),
    emailRadio: page.getByRole('radio', { name: 'E-mailben kérek választ' }),
    phone: page.getByLabel('Telefonszám', { exact: true }),
    email: page.getByLabel('E-mail-cím', { exact: true }),
    submit: page.getByRole('button', { name: 'Megkeresés előnézete' }),
    editPanel: page.locator('#inquiry-edit'),
    previewPanel: page.locator('#inquiry-preview'),
    previewTitle: page.getByRole('heading', { level: 3, name: 'Megkeresés előnézete' }),
    editButton: page.getByRole('button', { name: 'Adatok módosítása' }),
    mainCta: page.locator('a[data-cta="general"]'),
    foodWasteCta: page.locator('a[data-cta="food-waste"]'),
    errorFor: (id: string) => page.locator(`#${id}-hiba`),
  };
}

/** Az előnézet sorai [címke, érték] párokként. */
export async function previewRows(page: Page): Promise<[string, string][]> {
  return page.locator('#preview-list .preview__row').evaluateAll((rows) =>
    rows.map((row) => [
      row.querySelector('dt')?.textContent ?? '',
      row.querySelector('dd')?.textContent ?? '',
    ]),
  );
}

/** Konzolhibák, oldalhibák és sikertelen betöltések gyűjtése. */
export function collectProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => problems.push(`requestfailed: ${request.url()}`));
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
  });
  return problems;
}
