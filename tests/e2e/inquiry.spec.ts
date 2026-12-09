import { expect, test } from '@playwright/test';
import { inquiry, openDemo, previewRows } from './helpers';

test.describe('megkeresés és előnézet', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('fő CTA: új munkamenetben üres szolgáltatás, fókusz a szakasz címén', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.mainCta.click();
    await expect(f.sectionTitle).toBeFocused();
    await expect(f.editPanel).toBeVisible();
    await expect(f.service).toHaveValue('');
    await expect(f.service.locator('option:checked')).toHaveText('Válasszon szolgáltatást');
    await expect(f.phone).toBeHidden();
    await expect(f.email).toBeHidden();
  });

  test('ételmaradékos CTA: előválasztja az ételmaradék-elszállítást, a többi értéket megtartja', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Zsírfogótisztítás');
    await f.settlement.fill('Győr');
    await f.emailRadio.check();
    await f.email.fill('tulaj@pizzeria.hu');

    await f.foodWasteCta.click();
    await expect(f.sectionTitle).toBeFocused();
    await expect(f.service).toHaveValue('Ételmaradék-elszállítás');
    await expect(f.settlement).toHaveValue('Győr');
    await expect(f.emailRadio).toBeChecked();
    await expect(f.email).toHaveValue('tulaj@pizzeria.hu');

    // Az előválasztás átállítható.
    await f.service.selectOption('Étolaj-beszerzés');
    await expect(f.service).toHaveValue('Étolaj-beszerzés');
  });

  test('fő CTA megőrzi a már megadott értékeket, a szolgáltatást sem írja felül', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Ételmaradék-elszállítás');
    await f.settlement.fill('Szeged');
    await f.mainCta.click();
    await expect(f.sectionTitle).toBeFocused();
    await expect(f.service).toHaveValue('Ételmaradék-elszállítás');
    await expect(f.settlement).toHaveValue('Szeged');
  });

  test('üres űrlap: magyar hibaszövegek a mezők mellett, programozott társítással, fókusz az első hibán', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.submit.click();

    await expect(f.errorFor('szolgaltatas')).toHaveText('Válasszon szolgáltatást.');
    await expect(f.errorFor('telepules')).toHaveText('Adja meg a település nevét.');
    await expect(f.errorFor('valaszmod')).toHaveText('Válassza ki, hogyan kér választ.');
    await expect(f.service).toBeFocused();

    await expect(f.service).toHaveAttribute('aria-invalid', 'true');
    await expect(f.service).toHaveAccessibleDescription('Válasszon szolgáltatást.');
    await expect(f.settlement).toHaveAttribute('aria-invalid', 'true');
    await expect(f.settlement).toHaveAccessibleDescription('Adja meg a település nevét.');
    await expect(f.phoneRadio).toHaveAccessibleDescription('Válassza ki, hogyan kér választ.');
    await expect(f.emailRadio).toHaveAccessibleDescription('Válassza ki, hogyan kér választ.');
    await expect(f.previewPanel).toBeHidden();

    // A javított mező hibája gépelés közben eltűnik.
    await f.settlement.fill('Pécs');
    await expect(f.errorFor('telepules')).toBeHidden();
    await expect(f.settlement).not.toHaveAttribute('aria-invalid', 'true');
    await expect(f.settlement).not.toHaveAttribute('aria-describedby', /telepules-hiba/);
  });

  test('a csak szóközt tartalmazó érték hibát ad, a fókusz az első hibás mezőre kerül', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Étolaj-beszerzés');
    await f.settlement.fill('    ');
    await f.phoneRadio.check();
    await f.phone.fill('   ');
    await f.submit.click();
    await expect(f.settlement).toBeFocused();
    await expect(f.errorFor('telepules')).toHaveText('Adja meg a település nevét.');
    await expect(f.errorFor('telefon')).toHaveText('Adja meg a telefonszámot.');
    await expect(f.errorFor('szolgaltatas')).toBeHidden();
  });

  test('telefonos út: hibás számok, majd előnézet Enterrel', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Használt sütőolaj elszállítása');
    await f.settlement.fill('Hódmezővásárhely');
    await f.phoneRadio.check();
    await expect(f.phone).toBeVisible();
    await expect(f.email).toBeHidden();
    await expect(f.phone).toHaveAttribute('type', 'tel');
    await expect(f.phone).toHaveAttribute('inputmode', 'tel');
    await expect(f.phone).toHaveAccessibleDescription('Például: +36 30 123 4567');

    for (const [value, message] of [
      ['06 30 ABC 4567', 'A telefonszámban csak számjegy, szóköz, zárójel, kötőjel és az elején pluszjel szerepelhet.'],
      ['12 34', 'A telefonszám 7–15 számjegyből álljon.'],
      ['+36 30 1234 5678 9012', 'A telefonszám 7–15 számjegyből álljon.'],
    ] as const) {
      await f.phone.fill(value);
      await f.submit.click();
      await expect(f.errorFor('telefon')).toHaveText(message);
      await expect(f.phone).toBeFocused();
      await expect(f.phone).toHaveAccessibleDescription(`Például: +36 30 123 4567 ${message}`);
    }

    await f.phone.fill('+36 (30) 123-4567');
    await f.phone.press('Enter');

    await expect(f.previewPanel).toBeVisible();
    await expect(f.editPanel).toBeHidden();
    await expect(f.previewTitle).toBeFocused();
    expect(await previewRows(page)).toEqual([
      ['Szolgáltatás', 'Használt sütőolaj elszállítása'],
      ['Település', 'Hódmezővásárhely'],
      ['Válaszmód', 'Visszahívást kérek'],
      ['Telefonszám', '+36 (30) 123-4567'],
    ]);

    // Nincs küldőgomb, és nincs sikeres küldést vagy vállalást jelző szöveg.
    await expect(f.previewPanel.getByRole('button')).toHaveText(['Adatok módosítása']);
    await expect(f.previewPanel.locator('[type="submit"], form')).toHaveCount(0);
    const previewText = await f.previewPanel.innerText();
    expect(previewText).toContain('nem küldtük el');
    expect(previewText).not.toMatch(/sikeres|köszönjük|elküldtük|hamarosan|felvesszük|vállal/i);
  });

  test('e-mailes út: hibás formátum, majd előnézet', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Zsírfogótisztítás');
    await f.settlement.fill('Nyíregyháza');
    await f.emailRadio.check();
    await expect(f.email).toBeVisible();
    await expect(f.phone).toBeHidden();
    await expect(f.email).toHaveAttribute('type', 'email');

    for (const value of ['tulaj@', 'tulaj.kifozde.hu', 'tulaj @kifozde.hu']) {
      await f.email.fill(value);
      await f.submit.click();
      await expect(f.errorFor('email')).toHaveText('Adjon meg érvényes e-mail-címet, például: nev@pelda.hu.');
      await expect(f.email).toBeFocused();
    }
    await f.email.fill('   ');
    await f.submit.click();
    await expect(f.errorFor('email')).toHaveText('Adja meg az e-mail-címet.');

    await f.email.fill('tulaj@kifozde.hu');
    await f.submit.click();
    await expect(f.previewTitle).toBeFocused();
    expect(await previewRows(page)).toEqual([
      ['Szolgáltatás', 'Zsírfogótisztítás'],
      ['Település', 'Nyíregyháza'],
      ['Válaszmód', 'E-mailben kérek választ'],
      ['E-mail-cím', 'tulaj@kifozde.hu'],
    ]);
  });

  test('csatornaváltás: az inaktív elérhetőség kimarad az ellenőrzésből és az előnézetből', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Étolaj-beszerzés');
    await f.settlement.fill('Kecskemét');
    await f.phoneRadio.check();
    await f.phone.fill('abc');
    await f.submit.click();
    await expect(f.errorFor('telefon')).toBeVisible();

    await f.emailRadio.check();
    await expect(f.phone).toBeHidden();
    await expect(f.errorFor('telefon')).toBeHidden();
    await expect(f.email).toBeVisible();
    await f.email.fill('rendeles@etterem.hu');
    await f.submit.click();

    await expect(f.previewTitle).toBeFocused();
    const rows = await previewRows(page);
    expect(rows).toContainEqual(['E-mail-cím', 'rendeles@etterem.hu']);
    expect(rows.map(([label]) => label)).not.toContain('Telefonszám');
    expect(JSON.stringify(rows)).not.toContain('abc');
  });

  test('visszaszerkesztés: az űrlap a megadott értékekkel nyílik, fókusz az első mezőn', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Ételmaradék-elszállítás');
    await f.settlement.fill('Tiszaújváros');
    await f.phoneRadio.check();
    await f.phone.fill('06 30 123 4567');
    await f.submit.click();
    await expect(f.previewTitle).toBeFocused();

    await f.editButton.click();
    await expect(f.editPanel).toBeVisible();
    await expect(f.previewPanel).toBeHidden();
    await expect(f.service).toBeFocused();
    await expect(f.service).toHaveValue('Ételmaradék-elszállítás');
    await expect(f.settlement).toHaveValue('Tiszaújváros');
    await expect(f.phoneRadio).toBeChecked();
    await expect(f.phone).toHaveValue('06 30 123 4567');
  });

  test('előnézetből mindkét CTA a szerkesztési nézetet nyitja; az ételmaradékos csak a szolgáltatást állítja', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    await f.service.selectOption('Étolaj-beszerzés');
    await f.settlement.fill('Eger');
    await f.phoneRadio.check();
    await f.phone.fill('+36 1 234 5678');
    await f.submit.click();
    await expect(f.previewPanel).toBeVisible();

    await f.mainCta.click();
    await expect(f.editPanel).toBeVisible();
    await expect(f.previewPanel).toBeHidden();
    await expect(f.sectionTitle).toBeFocused();
    await expect(f.service).toHaveValue('Étolaj-beszerzés');

    await f.submit.click();
    await expect(f.previewPanel).toBeVisible();
    await f.foodWasteCta.click();
    await expect(f.editPanel).toBeVisible();
    await expect(f.sectionTitle).toBeFocused();
    await expect(f.service).toHaveValue('Ételmaradék-elszállítás');
    await expect(f.settlement).toHaveValue('Eger');
    await expect(f.phone).toHaveValue('+36 1 234 5678');
  });

  test('a kitöltött értékek szövegként jelennek meg', async ({ page }) => {
    await openDemo(page);
    const f = inquiry(page);
    const hostile = '<img src=x onerror="window.__xss=1">Bük';
    await f.service.selectOption('Étolaj-beszerzés');
    await f.settlement.fill(hostile);
    await f.emailRadio.check();
    await f.email.fill('a@b.hu');
    await f.submit.click();
    expect(await previewRows(page)).toContainEqual(['Település', hostile]);
    await expect(f.previewPanel.locator('img')).toHaveCount(0);
    expect(await page.evaluate(() => (window as { __xss?: number }).__xss)).toBeUndefined();
  });
});
