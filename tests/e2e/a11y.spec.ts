import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { inquiry, openDemo } from './helpers';

async function expectNoAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  expect(
    results.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target).join(', ')}`),
  ).toEqual([]);
}

/** A fókuszált elem rövid leírása a tabulálási sorrend ellenőrzéséhez. */
async function focusedLabel(page: Page): Promise<string> {
  return page.evaluate(() => {
    const active = document.activeElement as HTMLElement | null;
    if (!active) return '';
    if (active.id) return `#${active.id}`;
    return (active.textContent ?? '').replace(/\s+/g, ' ').trim();
  });
}

for (const width of [390, 1440]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('axe: alapállapot, hibás űrlap és előnézet', async ({ page }) => {
      await openDemo(page);
      await expectNoAxeViolations(page);

      const f = inquiry(page);
      await f.phoneRadio.check();
      await f.submit.click();
      await expect(f.errorFor('telefon')).toBeVisible();
      await expectNoAxeViolations(page);

      await f.service.selectOption('Étolaj-beszerzés');
      await f.settlement.fill('Debrecen');
      await f.phone.fill('06 52 123 456');
      await f.submit.click();
      await expect(f.previewTitle).toBeFocused();
      await expectNoAxeViolations(page);
    });
  });
}

test.describe('szerkezet és billentyűzet', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('szemantikus címsorok és közös rádiócsoport-címke', async ({ page }) => {
    await openDemo(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'Szolgáltatások',
      'Ételmaradék-elszállítás',
      'Egyeztetés a telephelyről',
      'Kapcsolat',
    ]);
    const f = inquiry(page);
    await expect(f.channelGroup).toBeVisible();
    await expect(f.channelGroup.getByRole('radio')).toHaveCount(2);
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
  });

  test('követhető tabulálási sorrend', async ({ page }) => {
    await openDemo(page);
    const order: string[] = [];
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      order.push(await focusedLabel(page));
    }
    expect(order).toEqual([
      'Ugrás a tartalomra',
      'Szolgáltatások',
      'Kapcsolat',
      'Hívás',
      'Egyeztetés indítása',
      'Ételmaradék-elszállítás részletei',
      'Egyeztetés indítása ételmaradék-elszállításról',
      '#szolgaltatas',
      '#telepules',
      '#valaszmod-telefon',
      '#preview-button',
      '+36 1 269 2216',
    ]);
  });

  test('teljes út csak billentyűzettel, látható fókuszjelzéssel', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);

    await page.keyboard.press('Tab'); // ugrólink
    await page.keyboard.press('Tab'); // Szolgáltatások
    await page.keyboard.press('Tab'); // Kapcsolat
    await page.keyboard.press('Tab'); // Hívás
    await page.keyboard.press('Tab'); // fő CTA
    await expect(f.mainCta).toBeFocused();
    const outline = await f.mainCta.evaluate((el) => {
      const style = getComputedStyle(el);
      return { width: Number.parseFloat(style.outlineWidth), styleName: style.outlineStyle };
    });
    expect(outline.styleName).toBe('solid');
    expect(outline.width).toBeGreaterThanOrEqual(2);

    await page.keyboard.press('Enter');
    await expect(f.sectionTitle).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(f.service).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(f.service).toHaveValue('Étolaj-beszerzés');

    await page.keyboard.press('Tab');
    await expect(f.settlement).toBeFocused();
    await page.keyboard.type('Győr');

    await page.keyboard.press('Tab');
    await expect(f.phoneRadio).toBeFocused();
    await page.keyboard.press('Space');
    await expect(f.phoneRadio).toBeChecked();

    await page.keyboard.press('Tab');
    await expect(f.phone).toBeFocused();
    await page.keyboard.type('+36 96 123 456');
    await page.keyboard.press('Enter');
    await expect(f.previewTitle).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(f.editButton).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(f.service).toBeFocused();
    await expect(f.settlement).toHaveValue('Győr');
  });
});
