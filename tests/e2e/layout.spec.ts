import { expect, test } from '@playwright/test';
import { DEMO_PATH, PHONE_HREF, collectProblems, openDemo } from './helpers';

const BREAKPOINTS = [320, 390, 768, 1024, 1440] as const;

for (const width of BREAKPOINTS) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test('betöltés, konzol, túlcsordulás, betűk és hierarchia', async ({ page }) => {
      const problems = collectProblems(page);
      await openDemo(page);
      await page.evaluate(() => document.fonts.ready);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, 'vízszintes túlcsordulás').toBe(0);

      const loadedWeights = await page.evaluate(() =>
        [...document.fonts]
          .filter((face) => face.family.replace(/"/g, '') === 'Source Sans 3' && face.status === 'loaded')
          .map((face) => face.weight),
      );
      expect(loadedWeights).toEqual(expect.arrayContaining(['400', '600']));

      const typography = await page.evaluate(() => {
        const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
        const px = (value: string) => Number.parseFloat(value);
        return {
          body: px(style('body').fontSize),
          bodyWeight: style('body').fontWeight,
          bodyFamily: style('body').fontFamily,
          h1: px(style('h1').fontSize),
          h1Weight: style('h1').fontWeight,
          h2: px(style('h2').fontSize),
          input: px(style('#telepules').fontSize),
          select: px(style('#szolgaltatas').fontSize),
        };
      });
      expect(typography.bodyFamily).toContain('Source Sans 3');
      expect(typography.bodyFamily).toContain('sans-serif');
      expect(typography.bodyWeight).toBe('400');
      expect(typography.h1Weight).toBe('600');
      expect(typography.body).toBeGreaterThanOrEqual(17);
      expect(typography.body).toBeLessThanOrEqual(18);
      expect(typography.input).toBeGreaterThanOrEqual(16);
      expect(typography.select).toBeGreaterThanOrEqual(16);
      expect(typography.h2).toBeGreaterThanOrEqual(28);
      expect(typography.h2).toBeLessThanOrEqual(36);
      if (width >= 1024) {
        expect(typography.h1).toBeGreaterThanOrEqual(52);
        expect(typography.h1).toBeLessThanOrEqual(56);
      } else if (width >= 360 && width < 768) {
        expect(typography.h1).toBe(36);
      }

      // Margó: 20 px mobilon, 32 px nagyobb nézeten; legfeljebb 1120 px tartalomszélesség.
      const h1Box = await page.locator('h1').boundingBox();
      const servicesBox = await page.locator('.services').boundingBox();
      if (width < 768) expect(h1Box?.x).toBe(20);
      else if (width < 1184) expect(h1Box?.x).toBe(32);
      expect(servicesBox?.width).toBeLessThanOrEqual(1120);

      // Az űrlap egy oszlop, legfeljebb 560 px.
      const formBox = await page.locator('#inquiry-form').boundingBox();
      expect(formBox?.width).toBeLessThanOrEqual(560);

      // Érintési célok legalább 44 px magasak és szélesek.
      const smallTargets = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('a, button, select, input:not([type="radio"]), label.choice')]
          .filter((el) => !el.classList.contains('skip-link') && el.getClientRects().length > 0)
          .map((el) => ({ el: el.id || el.textContent?.trim() || el.tagName, rect: el.getBoundingClientRect() }))
          .filter(({ rect }) => rect.height < 44 || rect.width < 44)
          .map(({ el, rect }) => `${el}: ${rect.width}×${rect.height}`),
      );
      expect(smallTargets).toEqual([]);

      // Fejléc: mobilon márkajel + hívás, nagyobb nézeten ugrólinkek is.
      await expect(page.locator('.brand')).toContainText('Neptun Olaj');
      await expect(page.locator('.brand__mark')).toHaveText('N');
      await expect(page.getByRole('link', { name: /^Hívás/ })).toBeVisible();
      const nav = page.getByRole('navigation');
      if (width < 768) await expect(nav).toBeHidden();
      else await expect(nav).toBeVisible();

      // Nyitóblokk: 1024 alatt egymás alatt (cím, szöveg, CTA a vizuál előtt), felette két oszlop.
      const ctaBox = await page.locator('a[data-cta="general"]').boundingBox();
      const pairBox = await page.locator('.pair').boundingBox();
      if (!ctaBox || !pairBox || !h1Box) throw new Error('hiányzó nyitóelem');
      if (width < 1024) {
        expect(pairBox.y).toBeGreaterThan(ctaBox.y + ctaBox.height);
      } else {
        expect(pairBox.x).toBeGreaterThan(h1Box.x + h1Box.width);
        const textBox = await page.locator('.hero__text').boundingBox();
        const gridBox = await page.locator('.hero__grid').boundingBox();
        const share = textBox!.width / (gridBox!.width - 2 * 32);
        expect(share).toBeGreaterThan(0.5);
        expect(share).toBeLessThan(0.6);
      }

      // Szolgáltatási csoportok: 768 alatt egymás alatt, felette két oszlopban.
      const groups = page.locator('.service-group');
      const first = await groups.nth(0).boundingBox();
      const second = await groups.nth(1).boundingBox();
      if (width < 768) expect(second!.y).toBeGreaterThan(first!.y + first!.height);
      else expect(second!.y).toBe(first!.y);

      expect(problems).toEqual([]);
    });
  });
}

test.describe('390 px első képernyő', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('látszik a H1, az ajánlat, a fő CTA és a „Hívás”', async ({ page }) => {
    await openDemo(page);
    for (const locator of [
      page.getByRole('heading', { level: 1, name: 'Étolaj és elszállítás vendéglátóhelyeknek' }),
      page.locator('.hero__lead'),
      page.locator('a[data-cta="general"]'),
      page.getByRole('link', { name: /^Hívás/ }),
    ]) {
      await expect(locator).toBeInViewport({ ratio: 1 });
    }
  });
});

test.describe('linkek', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('mindkét híváslink célja tel:+3612692216 (hívás nélkül)', async ({ page }) => {
    await openDemo(page);
    const callLinks = page.locator('a[href^="tel:"]');
    await expect(callLinks).toHaveCount(2);
    for (const link of await callLinks.all()) await expect(link).toHaveAttribute('href', PHONE_HREF);

    const header = page.locator('a[data-call-link="header"]');
    await expect(header).toHaveText(/Hívás/);
    await expect(header).toHaveAccessibleName('Hívás: +36 1 269 2216');
    await expect(page.locator('a[data-call-link="footer"]')).toHaveText('+36 1 269 2216');
    await expect(page.locator('.site-footer')).toContainText('info@neptunolaj.hu');
  });

  test('ugrólinkek: Szolgáltatások, Kapcsolat, Ételmaradék-elszállítás részletei', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('link', { name: 'Szolgáltatások' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Szolgáltatások' })).toBeInViewport();

    await page.getByRole('link', { name: 'Ételmaradék-elszállítás részletei' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Ételmaradék-elszállítás' })).toBeInViewport();

    await page.getByRole('link', { name: 'Kapcsolat' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Kapcsolat' })).toBeInViewport();
  });

  test('az alapértelmezett útvonal megmarad és a demóra mutat', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Ügyféldemók' })).toBeVisible();
    await page.getByRole('link', { name: /Neptun Olaj/ }).click();
    await expect(page).toHaveURL(new RegExp(`${DEMO_PATH}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Étolaj és elszállítás vendéglátóhelyeknek');
  });
});

test.describe('felületi szöveg és tényállítások', () => {
  test('a felületi szöveg a brief szerint szerepel', async ({ page }) => {
    await openDemo(page);
    const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    for (const expected of [
      'Étolaj és elszállítás vendéglátóhelyeknek',
      'Napraforgó- és pálmaolaj, valamint használt sütőolaj és ételmaradék elszállítása éttermeknek, pizzériáknak és kifőzdéknek.',
      'Napraforgóolaj',
      'Pálmaolaj',
      'Használt sütőolaj elszállítása',
      'Ételmaradék-elszállítás',
      'Zsírfogótisztítás',
      'Ételmaradék-elszállítás részletei',
      'Budapest és környéke',
      'Balaton térsége',
      'A pontos kiszolgálás a település és az átvételi feltételek alapján derül ki. Más település esetén is kérhet egyedi egyeztetést.',
      'Az első egyeztetésen tisztázható, milyen ételmaradékról van szó, milyen edényzet szükséges, mekkora a várható mennyiség, milyen gyakran lenne szükség elszállításra, és milyen díjjal járna.',
      'Egyeztetés a telephelyről',
      'Bemutató. Az előnézetből nem küldünk megkeresést.',
      'Neptun Olaj · MHB Kft.',
      '+36 1 269 2216',
      'info@neptunolaj.hu',
    ]) {
      expect(text, expected).toContain(expected);
    }
    await expect(page.getByRole('heading', { level: 3 })).toHaveText([
      'Étolaj-beszerzés',
      'Elszállítás',
      'Zsírfogótisztítás',
    ]);
    await expect(page.locator('.pair__label')).toHaveText(['Étolaj-beszerzés', 'Elszállítás']);
    await expect(page.locator('.pair a, .pair button, .pair [tabindex]')).toHaveCount(0);
  });

  test('a két térség csak az ételmaradékos blokkban szerepel', async ({ page }) => {
    await openDemo(page);
    const outside = await page.evaluate(() => {
      const clone = document.body.cloneNode(true) as HTMLElement;
      clone.querySelector('#etelmaradek')?.remove();
      return clone.textContent ?? '';
    });
    expect(outside).not.toMatch(/Budapest|Balaton/);
  });

  test('nincs ár-, díjmentesség-, határidő-, év-, akció- vagy minősítési állítás', async ({ page }) => {
    await openDemo(page);
    const text = await page.locator('body').innerText();
    expect(text).not.toMatch(/\b(19|20)\d{2}\b/);
    expect(text).not.toMatch(/\d\s?Ft\b|forint|ingyen|díjmentes|akció|kedvezmény/i);
    expect(text).not.toMatch(/órán belül|napon belül|azonnal|garant|kapacitás|közös fuvar/i);
    expect(text).not.toMatch(/MOHU|engedély|minősít|tanúsít|ISO|partner|referenci/i);
    await expect(page.locator('img, video, iframe, picture')).toHaveCount(0);
  });
});
