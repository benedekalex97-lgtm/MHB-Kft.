import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PAGES, fillValid, mockApi, openForm } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function audit(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target).join(', ')}`)).toEqual([]);
}

for (const path of PAGES) {
  test(`akadálymentesség: ${path}`, async ({ page }) => {
    await page.goto(path);
    await audit(page);
  });
}

test('akadálymentesség: nyitott mobilmenü', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.menu-toggle').click();
  await audit(page);
});

test('akadálymentesség: űrlap hibákkal és visszaigazolással', async ({ page }) => {
  await mockApi(page);
  await openForm(page);
  await page.click('#submit-button');
  await audit(page);
  await fillValid(page, 'email');
  await page.click('#submit-button');
  await expect(page.locator('#inquiry-sent')).toBeVisible();
  await audit(page);
});

test('billentyűzettel: az ugrólink a tartalomra visz', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Ugrás a tartalomra' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#tartalom')).toBeFocused();
});
