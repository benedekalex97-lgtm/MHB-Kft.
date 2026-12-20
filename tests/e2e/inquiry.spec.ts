import { expect, test } from '@playwright/test';
import { API, PILLAR_PAGES, dataLayer, fillValid, mockApi, openForm } from './helpers';

test.describe('megkeresés', () => {
  test('üres küldésnél mezőnként jelez, az első hibás mezőre visz, és nem küld', async ({ page }) => {
    const requests = await mockApi(page);
    await openForm(page);
    await page.click('#submit-button');

    await expect(page.locator('#szolgaltatas-etolaj')).toBeFocused();
    await expect(page.locator('#szolgaltatas-hiba')).toHaveText('Jelölje be, miben segíthetünk.');
    for (const box of await page.locator('input[name="szolgaltatas"]').all()) {
      await expect(box).toHaveAttribute('aria-invalid', 'true');
      await expect(box).toHaveAttribute('aria-describedby', /szolgaltatas-hiba/);
    }
    await expect(page.locator('#valaszmod-telefon')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#adatkezeles-hiba')).toBeVisible();
    expect(requests).toHaveLength(0);

    // Javítás közben a hiba eltűnik.
    await page.check('#szolgaltatas-hasznalt-olaj');
    await expect(page.locator('#szolgaltatas-hiba')).toBeHidden();
    await expect(page.locator('#szolgaltatas-etolaj')).not.toHaveAttribute('aria-invalid', 'true');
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
      services: ['Zsírfogótisztítás'],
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
    await expect(page.locator('#szolgaltatas-etolaj')).toBeFocused();
    await expect(page.locator('input[name="szolgaltatas"]:checked')).toHaveCount(0);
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

  test('több szolgáltatás is bejelölhető, és mind a kérésbe kerül', async ({ page }) => {
    const requests = await mockApi(page);
    await openForm(page);
    await fillValid(page);
    await page.check('#szolgaltatas-etolaj');
    await page.click('#submit-button');
    await expect(page.locator('#inquiry-sent')).toBeVisible();
    expect(requests[0]!.postDataJSON().services).toEqual(['Étolaj-beszerzés', 'Zsírfogótisztítás']);
    await expect(page.locator('#sent-summary')).toContainText('Étolaj-beszerzés, Zsírfogótisztítás');
  });

  test('az általános gomb az űrlapra visz és megtartja a beírtat', async ({ page }) => {
    await openForm(page);
    await page.check('#szolgaltatas-zsirfogo');
    await page.locator('.hero [data-cta="general"]').click();
    await expect(page.locator('#szolgaltatas-etolaj')).toBeFocused();
    await expect(page.locator('#szolgaltatas-zsirfogo')).toBeChecked();
    await expect(page.locator('input[name="szolgaltatas"]:checked')).toHaveCount(1);
  });

  for (const [pillar, path] of Object.entries(PILLAR_PAGES)) {
    test(`${path}: a saját szolgáltatás eleve bejelölve, a gomb az oldalon lévő űrlapra visz`, async ({ page }) => {
      await openForm(page, path);
      const box = page.locator(`#szolgaltatas-${pillar}`);
      await expect(box).toBeChecked();
      await expect(page.locator('input[name="szolgaltatas"]:checked')).toHaveCount(1);

      await box.uncheck();
      await page.locator('.page-head').getByRole('link', { name: /Egyeztetést kérek/ }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(box).toBeChecked();
      await expect(box).toBeFocused();
    });
  }

  test('új megkeresésnél a szolgáltatásoldal saját szolgáltatása újra bejelölve', async ({ page }) => {
    await mockApi(page);
    await openForm(page, PILLAR_PAGES.etelmaradek);
    await fillValid(page);
    await page.click('#submit-button');
    await expect(page.locator('#inquiry-sent')).toBeVisible();
    await page.click('#new-inquiry');
    await expect(page.locator('#szolgaltatas-etelmaradek')).toBeChecked();
    await expect(page.locator('#szolgaltatas-zsirfogo')).not.toBeChecked();
  });

  test('a menü jelöli az aktuális oldalt, a Kapcsolat az oldalon lévő űrlapra visz', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PILLAR_PAGES.etolaj);
    const nav = page.locator('#fo-navigacio');
    await expect(nav.getByRole('link', { name: 'Étolaj' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.locator('[aria-current]')).toHaveCount(1);
    await expect(nav.getByRole('link', { name: 'Kapcsolat' })).toHaveAttribute('href', '#kapcsolat');

    await page.goto('/impresszum/');
    await expect(nav.getByRole('link', { name: 'Kapcsolat' })).toHaveAttribute('href', '/#kapcsolat');
    await expect(nav.locator('[aria-current]')).toHaveCount(0);
  });

  test('mérési események: megkeresés, hívás, CTA – személyes adat nélkül', async ({ page }) => {
    await mockApi(page);
    await openForm(page, PILLAR_PAGES.zsirfogo);
    // A tel: link valódi megnyitása nélkül.
    await page.evaluate(() =>
      document.addEventListener('click', (event) => {
        if ((event.target as Element).closest('a[href^="tel:"]')) event.preventDefault();
      }),
    );
    await page.locator('.page-head [data-call-link]').click();
    await page.locator('.page-head [data-cta]').click();
    await fillValid(page, 'email');
    await page.check('#szolgaltatas-etelmaradek');
    await page.click('#submit-button');
    await expect(page.locator('#inquiry-sent')).toBeVisible();

    const events = await dataLayer(page);
    expect(events).toEqual([
      { event: 'call_click', page_path: '/zsirfogo-tisztitas/', link_location: 'zsirfogo' },
      { event: 'cta_click', page_path: '/zsirfogo-tisztitas/', cta: 'zsirfogo' },
      { event: 'lead_submit', page_path: '/zsirfogo-tisztitas/', lead_services: 'etelmaradek,zsirfogo', lead_channel: 'email' },
    ]);
    expect(JSON.stringify(events)).not.toMatch(/Teszt|Elek|elek@|Budaörs|Sarok|Havonta/);
  });

  test('sikertelen küldésnél nincs megkeresés-esemény', async ({ page }) => {
    await mockApi(page, 502, { ok: false, code: 'send_failed' });
    await openForm(page);
    await fillValid(page);
    await page.click('#submit-button');
    await expect(page.getByRole('alert')).toBeVisible();
    expect((await dataLayer(page)).filter((event) => event.event === 'lead_submit')).toEqual([]);
  });

  test('a valódi végpont hibás kérésre 422-t ad (e-mail nélkül)', async ({ request }) => {
    const response = await request.post('/api/megkereses', { data: {} });
    expect(response.status()).toBe(422);
    expect((await response.json()).code).toBe('invalid');
  });
});
