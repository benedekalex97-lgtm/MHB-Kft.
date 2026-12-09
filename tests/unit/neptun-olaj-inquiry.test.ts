import { describe, expect, it } from 'vitest';
import {
  FOOD_WASTE_SERVICE,
  MESSAGES,
  SERVICES,
  buildPreviewRows,
  matchesHtmlEmailRule,
  normalizeText,
  validateEmail,
  validateField,
  validateInquiry,
  validatePhone,
  type InquiryValues,
} from '../../src/neptun-olaj/inquiry';

const empty: InquiryValues = { service: '', settlement: '', channel: '', phone: '', email: '' };

const phoneInquiry: InquiryValues = {
  service: 'Használt sütőolaj elszállítása',
  settlement: 'Hódmezővásárhely',
  channel: 'phone',
  phone: '+36 (30) 123-4567',
  email: '',
};

describe('szolgáltatások', () => {
  it('a négy választható szolgáltatás a felületi szöveg szerint', () => {
    expect(SERVICES).toEqual([
      'Étolaj-beszerzés',
      'Használt sütőolaj elszállítása',
      'Ételmaradék-elszállítás',
      'Zsírfogótisztítás',
    ]);
    expect(FOOD_WASTE_SERVICE).toBe('Ételmaradék-elszállítás');
  });
});

describe('validateInquiry', () => {
  it('üres űrlapnál a szolgáltatás, a település és a válaszmód hibás, mezősorrendben', () => {
    expect(validateInquiry(empty)).toEqual([
      { field: 'service', message: MESSAGES.serviceMissing },
      { field: 'settlement', message: MESSAGES.settlementMissing },
      { field: 'channel', message: MESSAGES.channelMissing },
    ]);
  });

  it('csak szóközt tartalmazó értékek hibát adnak', () => {
    const errors = validateInquiry({ ...empty, service: '  ', settlement: ' \t  ', channel: 'phone', phone: '   ' });
    expect(errors.map((error) => error.field)).toEqual(['service', 'settlement', 'phone']);
    expect(errors.find((error) => error.field === 'phone')?.message).toBe(MESSAGES.phoneMissing);
  });

  it('ismeretlen szolgáltatást nem fogad el', () => {
    expect(validateField('service', { ...phoneInquiry, service: 'Webshop' })).toBe(MESSAGES.serviceMissing);
  });

  it('érvényes telefonos megkeresés hibátlan, bármely (ékezetes) településnévvel', () => {
    expect(validateInquiry(phoneInquiry)).toEqual([]);
    expect(validateInquiry({ ...phoneInquiry, settlement: 'Győr' })).toEqual([]);
    expect(validateInquiry({ ...phoneInquiry, settlement: 'Nyíregyháza' })).toEqual([]);
  });

  it('az inaktív csatorna elérhetősége kimarad az ellenőrzésből', () => {
    expect(validateInquiry({ ...phoneInquiry, email: 'nem-email' })).toEqual([]);
    expect(
      validateInquiry({ ...phoneInquiry, channel: 'email', phone: 'abc', email: 'tulaj@etterem.hu' }),
    ).toEqual([]);
  });

  it('e-mail csatornánál a hiányzó e-mail-cím hibát ad', () => {
    expect(validateInquiry({ ...phoneInquiry, channel: 'email' })).toEqual([
      { field: 'email', message: MESSAGES.emailMissing },
    ]);
  });

  it('ismeretlen csatornaértéket nem fogad el', () => {
    expect(validateField('channel', { ...phoneInquiry, channel: 'fax' })).toBe(MESSAGES.channelMissing);
  });
});

describe('validatePhone', () => {
  it.each(['+36 1 269 2216', '06 30 123 4567', '(06-1) 269-2216', '1234567', '+123456789012345'])(
    'elfogadja: %s',
    (value) => {
      expect(validatePhone(value)).toBeNull();
    },
  );

  it('7–15 számjegyet kér', () => {
    expect(validatePhone('123 456')).toBe(MESSAGES.phoneDigitCount);
    expect(validatePhone('+1234567890123456')).toBe(MESSAGES.phoneDigitCount);
    expect(validatePhone('+ ( ) -')).toBe(MESSAGES.phoneDigitCount);
  });

  it.each(['06 30 ABC 4567', '06/30/1234567', '06 30 123 4567 +', '06.30.123.4567', '++36 1 269 2216'])(
    'nem engedett karakter: %s',
    (value) => {
      expect(validatePhone(value)).toBe(MESSAGES.phoneCharacters);
    },
  );

  it('üres és csak szóközös érték', () => {
    expect(validatePhone('')).toBe(MESSAGES.phoneMissing);
    expect(validatePhone('    ')).toBe(MESSAGES.phoneMissing);
  });
});

describe('validateEmail', () => {
  it('a HTML-szabvány szerinti formátumot kéri', () => {
    expect(validateEmail('tulaj@pizzeria.hu')).toBeNull();
    expect(validateEmail('  tulaj@pizzeria.hu  ')).toBeNull();
    expect(validateEmail('tulaj@pizzeria')).toBeNull(); // a HTML-szabály szerint érvényes
    expect(validateEmail('tulaj.pizzeria.hu')).toBe(MESSAGES.emailFormat);
    expect(validateEmail('tulaj@')).toBe(MESSAGES.emailFormat);
    expect(validateEmail('tulaj @pizzeria.hu')).toBe(MESSAGES.emailFormat);
    expect(validateEmail('   ')).toBe(MESSAGES.emailMissing);
  });

  it('a böngésző saját ellenőrzése is beköthető', () => {
    expect(validateEmail('barmi', () => true)).toBeNull();
    expect(validateEmail('tulaj@pizzeria.hu', () => false)).toBe(MESSAGES.emailFormat);
    expect(matchesHtmlEmailRule('a@b.hu')).toBe(true);
  });
});

describe('buildPreviewRows', () => {
  it('telefonos út: szolgáltatás, település, válaszmód és telefonszám', () => {
    expect(buildPreviewRows({ ...phoneInquiry, email: 'rejtett@pelda.hu' })).toEqual([
      { label: 'Szolgáltatás', value: 'Használt sütőolaj elszállítása' },
      { label: 'Település', value: 'Hódmezővásárhely' },
      { label: 'Válaszmód', value: 'Visszahívást kérek' },
      { label: 'Telefonszám', value: '+36 (30) 123-4567' },
    ]);
  });

  it('e-mailes út: az inaktív telefonszám nem kerül az előnézetbe', () => {
    const rows = buildPreviewRows({
      ...phoneInquiry,
      service: 'Ételmaradék-elszállítás',
      settlement: '  Szeged  ',
      channel: 'email',
      email: ' tulaj@kifozde.hu ',
    });
    expect(rows).toEqual([
      { label: 'Szolgáltatás', value: 'Ételmaradék-elszállítás' },
      { label: 'Település', value: 'Szeged' },
      { label: 'Válaszmód', value: 'E-mailben kérek választ' },
      { label: 'E-mail-cím', value: 'tulaj@kifozde.hu' },
    ]);
    expect(JSON.stringify(rows)).not.toContain('123-4567');
  });

  it('válaszmód nélkül nem épít előnézetet', () => {
    expect(() => buildPreviewRows({ ...phoneInquiry, channel: '' })).toThrow();
  });
});

describe('normalizeText', () => {
  it('levágja és összevonja a szóközöket', () => {
    expect(normalizeText('  Balaton   fűzfő ')).toBe('Balaton fűzfő');
  });
});
