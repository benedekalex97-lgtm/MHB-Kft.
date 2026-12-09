import { expect, test } from '@playwright/test';
import { PAGES } from './helpers';

const WIDTHS = [320, 390, 768, 1024, 1440];

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('nincs vízszintes görgetés egyik oldalon sem', async ({ page }) => {
      for (const path of PAGES) {
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, path).toBeLessThanOrEqual(0);
      }
    });

    test('a hívás gomb mindig látszik, a menü a szélességhez igazodik', async ({ page }) => {
      await page.goto('/');
      const call = page.locator('.site-header .call-button');
      await expect(call).toBeVisible();
      await expect(call).toHaveAccessibleName('Hívás: +36 1 269 2216');
      const nav = page.locator('#fo-navigacio');
      const toggle = page.locator('.menu-toggle');

      if (width >= 1024) {
        await expect(toggle).toBeHidden();
        await expect(nav).toBeVisible();
        return;
      }

      await expect(nav).toBeHidden();
      await expect(toggle).toHaveAccessibleName('Menü');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(nav).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(nav).toBeHidden();
      await expect(toggle).toBeFocused();

      await toggle.click();
      await nav.getByRole('link', { name: 'Kapcsolat' }).click();
      await expect(nav).toBeHidden();
    });
  });
}

test('a nyitócím két mondata egy-egy sorban áll 390px felett', async ({ page }) => {
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const ratios = await page.locator('.hero__line').evaluateAll((lines) =>
      lines.map((line) => line.getBoundingClientRect().height / parseFloat(getComputedStyle(line).lineHeight)),
    );
    for (const ratio of ratios) expect(ratio, `${width}px`).toBeLessThan(1.5);
  }
});

test('mozgáscsökkentésnél nincs animáció', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/');
  const animation = await page.locator('.vial').first().evaluate((el) => getComputedStyle(el, '::before').animationName);
  expect(animation).toBe('none');
  await context.close();
});
