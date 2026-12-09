import { describe, expect, it } from 'vitest';
import {
  MESSAGES,
  buildInquiryEmail,
  buildSummaryRows,
  coerceInquiry,
  validateField,
  validateInquiry,
  validatePhone,
  type InquiryValues,
} from '../../src/shared/inquiry';

const valid: InquiryValues = {
  service: 'Használt sütőolaj elszállítása',
  settlement: '  Siófok ',
  name: 'Kiss  Anna',
  business: '',
  channel: 'phone',
  phone: '+36 30 123 4567',
  email: '',
  note: '',
  consent: true,
};

describe('validateInquiry', () => {
  it('elfogad egy kitöltött, telefonos megkeresést', () => {
    expect(validateInquiry(valid)).toEqual([]);
  });

  it('a hibákat az űrlap sorrendjében adja vissza', () => {
    const errors = validateInquiry({ ...valid, service: '', name: ' ', channel: '', consent: false });
    expect(errors.map((error) => error.field)).toEqual(['service', 'name', 'channel', 'consent']);
  });

  it('csak a választott csatorna elérhetőségét ellenőrzi', () => {
    expect(validateField('email', { ...valid, channel: 'phone', email: 'nem-email' })).toBeNull();
    expect(validateField('phone', { ...valid, channel: 'email', phone: 'x' })).toBeNull();
    expect(validateField('email', { ...valid, channel: 'email', email: '' })).toBe(MESSAGES.emailMissing);
    expect(validateField('email', { ...valid, channel: 'email', email: 'anna@' })).toBe(MESSAGES.emailFormat);
    expect(validateField('email', { ...valid, channel: 'email', email: 'anna@pelda.hu' })).toBeNull();
  });

  it('ismeretlen szolgáltatást nem fogad el', () => {
    expect(validateField('service', { ...valid, service: 'Ingyenes olaj' })).toBe(MESSAGES.serviceMissing);
  });

  it('ellenőrzi a hosszkorlátokat', () => {
    expect(validateField('note', { ...valid, note: 'a'.repeat(1001) })).toBe(MESSAGES.noteTooLong);
    expect(validateField('business', { ...valid, business: 'a'.repeat(121) })).toBe(MESSAGES.businessTooLong);
  });
});

describe('validatePhone', () => {
  it.each([
    ['+36 30 123 4567', null],
    ['06 (1) 269-2216', null],
    ['', MESSAGES.phoneMissing],
    ['+36 30 abc', MESSAGES.phoneCharacters],
    ['123 45', MESSAGES.phoneDigitCount],
    ['1234567890123456', MESSAGES.phoneDigitCount],
  ])('%s', (input, expected) => {
    expect(validatePhone(input)).toBe(expected);
  });
});

describe('összegzés és e-mail', () => {
  it('normalizált sorokat ad, az üres opcionális mezők nélkül', () => {
    expect(buildSummaryRows(valid)).toEqual([
      { label: 'Szolgáltatás', value: 'Használt sütőolaj elszállítása' },
      { label: 'Település', value: 'Siófok' },
      { label: 'Név', value: 'Kiss Anna' },
      { label: 'Válaszmód', value: 'Visszahívást kérek' },
      { label: 'Telefonszám', value: '+36 30 123 4567' },
    ]);
  });

  it('e-mailes válasznál a válaszcím a megadott e-mail, a telefonszám nem kerül bele', () => {
    const email = buildInquiryEmail({
      ...valid,
      channel: 'email',
      email: ' anna@pelda.hu ',
      phone: '+36 30 999 9999',
      note: 'Heti\nkét alkalom',
    });
    expect(email.subject).toBe('Új megkeresés: Használt sütőolaj elszállítása – Siófok');
    expect(email.replyTo).toBe('anna@pelda.hu');
    expect(email.text).toContain('E-mail-cím: anna@pelda.hu');
    expect(email.text).toContain('Megjegyzés:\nHeti\nkét alkalom');
    expect(email.text).not.toContain('999');
  });

  it('telefonos válasznál nincs válaszcím', () => {
    expect(buildInquiryEmail(valid).replyTo).toBeNull();
  });
});

describe('coerceInquiry', () => {
  it('csak szöveget és szó szerinti true hozzájárulást fogad el', () => {
    const values = coerceInquiry({ service: 5, name: 'Anna', consent: 'true', extra: '<b>' });
    expect(values).toMatchObject({ service: '', name: 'Anna', consent: false });
    expect(values).not.toHaveProperty('extra');
    expect(coerceInquiry(null).consent).toBe(false);
    expect(coerceInquiry({ consent: true }).consent).toBe(true);
  });
});
