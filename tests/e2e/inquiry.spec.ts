import { expect, test } from '@playwright/test';
import { API, fillValid, mockApi, openForm } from './helpers';

test.describe('megkeresés', () => {
  test('üres küldésnél mezőnként jelez, az első hibás mezőre visz, és nem küld', async ({ page }) => {
    const requests = await mockApi(page);
    await openForm(page);
    await page.click('#submit-button');

    await expect(page.locator('#szolgaltatas')).toBeFocused();
    await expect(page.locator('#szolgaltatas-hiba')).toHaveText('Válasszon szolgáltatást.');
    await expect(page.locator('#szolgaltatas')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#szolgaltatas')).toHaveAttribute('aria-describedby', /szolgaltatas-hiba/);
    await expect(page.locator('#valaszmod-telefon')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#adatkezeles-hiba')).toBeVisible();
    expect(requests).toHaveLength(0);

    // Javítás közben a hiba eltűnik.
    await page.selectOption('#szolgaltatas', 'Étolaj-beszerzés');
    await expect(page.locator('#szolgaltatas-hiba')).toBeHidden();
    await expect(page.locator('#szolgaltatas')).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('a válaszmód szerint jelenik meg a telefon vagy az e-mail mező', async ({ page }) => {
    await openForm(page);
    await expect(page.locator('#telefon')).toBeHidden();
    await expect(page.locator('#email')).toBeHidden();
    await page.check('#valaszmod-email');
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#telefon')).toBeHidden();
    await page.check('#valaszmod-telefon');
    await expect(page.locator('#telefon')).toBeVisible();
    await expect(page.locator('#email')).toBeHidden();
  });

  test('a böngésző e-mail-szabályával ellenőriz', async ({ page }) => {
    await openForm(page);
    await fillValid(page, 'email');
    await page.fill('#email', 'elek@');
    await page.click('#submit-button');
    await expect(page.locator('#email')).toBeFocused();
    await expect(page.locator('#email-hiba')).toContainText('érvényes e-mail-címet');
  });

  test('sikeres küldés: egy JSON-kérés, visszaigazolás összegzéssel', async ({ page }) => {
    const requests = await mockApi(page);
    await openForm(page);
    const url = page.url();
    await fillValid(page);
    await page.click('#submit-button');

    await expect(page.locator('#sent-cim')).toBeFocused();
    await expect(page.locator('#inquiry-edit')).toBeHidden();
    expect(requests).toHaveLength(1);
    const request = requests[0]!;
    expect(request.method()).toBe('POST');
    expect(request.headers()['content-type']).toContain('application/json');
    expect(request.postDataJSON()).toEqual({
      service: 'Zsírfogótisztítás',
      settlement: 'Budaörs',
      name: 'Teszt Elek',
      business: 'Sarok Pizzéria',
      channel: 'phone',
      phone: '+36 30 123 4567',
      email: '',
      note: 'Havonta egyszer.',
      consent: true,
      website: '',
    });

    const summary = page.locator('#sent-summary');
    await expect(summary.locator('dt')).toHaveText([
      'Szolgáltatás',
      'Település',
      'Név',
      'Vendéglátóhely',
      'Válaszmód',
      'Telefonszám',
      'Megjegyzés',
    ]);
    await expect(summary).toContainText('Sarok Pizzéria');
    expect(page.url()).toBe(url);

    await page.click('#new-inquiry');
    await expect(page.locator('#szolgaltatas')).toBeFocused();
    await expect(page.locator('#szolgaltatas')).toHaveValue('');
    await expect(page.locator('#nev')).toHaveValue('');
    await expect(page.locator('#telefon')).toBeHidden();
  });

  test('a szerver mezőhibáit a mezőkhöz rendeli', async ({ page }) => {
    await mockApi(page, 422, { ok: false, code: 'invalid', errors: [{ field: 'name', message: 'Adja meg a nevét.' }] });
    await openForm(page);
    await fillValid(page);
    await page.click('#submit-button');
    await expect(page.locator('#nev')).toBeFocused();
    await expect(page.locator('#nev-hiba')).toHaveText('Adja meg a nevét.');
  });

  test('küldési hibánál figyelmeztet, telefonos lehetőséggel, és megtartja az adatokat', async ({ page }) => {
    await mockApi(page, 502, { ok: false, code: 'send_failed' });
    await openForm(page);
    await fillValid(page);
    await page.click('#submit-button');

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('Most nem sikerült elküldeni');
    await expect(alert.getByRole('link', { name: '+36 1 269 2216' })).toHaveAttribute('href', 'tel:+3612692216');
    await expect(page.locator('#nev')).toHaveValue('Teszt Elek');
    await expect(page.locator('#submit-button')).toBeEnabled();
  });

  test('hálózati hibánál is figyelmeztet', async ({ page }) => {
    await page.route(API, (route) => route.abort('internetdisconnected'));
    await openForm(page);
    await fillValid(page);
    await page.click('#submit-button');
    await expect(page.getByRole('alert')).toContainText('Nem sikerült kapcsolódni');
  });

  test('az ételmaradékos gomb előválasztja a szolgáltatást, az általános megtartja a beírtat', async ({ page }) => {
    await openForm(page);
    await page.selectOption('#szolgaltatas', 'Zsírfogótisztítás');
    await page.locator('.hero [data-cta="general"]').click();
    await expect(page.locator('#szolgaltatas')).toBeFocused();
    await expect(page.locator('#szolgaltatas')).toHaveValue('Zsírfogótisztítás');

    await page.locator('[data-cta="food-waste"]').click();
    await expect(page.locator('#szolgaltatas')).toBeFocused();
    await expect(page.locator('#szolgaltatas')).toHaveValue('Ételmaradék-elszállítás');
  });

  test('az ételmaradék oldalról érkezve előválasztott a szolgáltatás', async ({ page }) => {
    await page.goto('/etelmaradek-elszallitas/');
    await page.locator('.page-head').getByRole('link', { name: /Egyeztetést kérek/ }).click();
    await expect(page).toHaveURL(/#egyeztetes-etelmaradek$/);
    await expect(page.locator('#szolgaltatas')).toHaveValue('Ételmaradék-elszállítás');
  });

  test('a valódi végpont hibás kérésre 422-t ad (e-mail nélkül)', async ({ request }) => {
    const response = await request.post('/api/megkereses', { data: {} });
    expect(response.status()).toBe(422);
    expect((await response.json()).code).toBe('invalid');
  });
});
