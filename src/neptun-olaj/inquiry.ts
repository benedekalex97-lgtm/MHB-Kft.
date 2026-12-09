/**
 * Neptun Olaj – megkeresés-előnézet tiszta logikája (DOM nélkül, egységtesztelhető).
 * Az adatok csak az oldal memóriájában élnek; itt semmi nem küld, ment vagy naplóz.
 */

export const SERVICES = [
  'Étolaj-beszerzés',
  'Használt sütőolaj elszállítása',
  'Ételmaradék-elszállítás',
  'Zsírfogótisztítás',
] as const;

export type Service = (typeof SERVICES)[number];

export const FOOD_WASTE_SERVICE: Service = 'Ételmaradék-elszállítás';

export const CHANNEL_LABELS = {
  phone: 'Visszahívást kérek',
  email: 'E-mailben kérek választ',
} as const;

export type Channel = keyof typeof CHANNEL_LABELS;

export interface InquiryValues {
  service: string;
  settlement: string;
  channel: string;
  phone: string;
  email: string;
}

export type FieldKey = keyof InquiryValues;

/** A mezők sorrendje az űrlapon – az első hibás mező kapja a fókuszt. */
export const FIELD_ORDER: readonly FieldKey[] = ['service', 'settlement', 'channel', 'phone', 'email'];

export interface FieldError {
  field: FieldKey;
  message: string;
}

export interface PreviewRow {
  label: string;
  value: string;
}

export type EmailFormatCheck = (value: string) => boolean;

export const MESSAGES = {
  serviceMissing: 'Válasszon szolgáltatást.',
  settlementMissing: 'Adja meg a település nevét.',
  channelMissing: 'Válassza ki, hogyan kér választ.',
  phoneMissing: 'Adja meg a telefonszámot.',
  phoneCharacters:
    'A telefonszámban csak számjegy, szóköz, zárójel, kötőjel és az elején pluszjel szerepelhet.',
  phoneDigitCount: 'A telefonszám 7–15 számjegyből álljon.',
  emailMissing: 'Adja meg az e-mail-címet.',
  emailFormat: 'Adjon meg érvényes e-mail-címet, például: nev@pelda.hu.',
} as const;

/**
 * A HTML szabvány „valid e-mail address” szabálya – ugyanaz, amit a böngésző
 * `type="email"` mezője alkalmaz. A böngészőben a DOM-os ellenőrzés fut
 * (lásd main.ts), ez a tartalék a DOM nélküli futtatáshoz és a tesztekhez.
 */
const HTML_EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export const matchesHtmlEmailRule: EmailFormatCheck = (value) => HTML_EMAIL_PATTERN.test(value);

/** Plusz csak az elején; utána számjegy, szóköz, zárójel, kötőjel. */
const PHONE_ALLOWED_PATTERN = /^\+?[0-9\s()-]+$/;
const PHONE_MIN_DIGITS = 7;
const PHONE_MAX_DIGITS = 15;

export function isService(value: string): value is Service {
  return (SERVICES as readonly string[]).includes(value);
}

export function isChannel(value: string): value is Channel {
  return Object.hasOwn(CHANNEL_LABELS, value);
}

/** Szóközök levágása és belső szóközök összevonása a megjelenítéshez. */
export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Az aktuálisan választott válaszmódhoz tartozó elérhetőségi mező, ha van. */
export function activeContactField(channel: string): 'phone' | 'email' | null {
  return isChannel(channel) ? channel : null;
}

export function validatePhone(raw: string): string | null {
  const value = raw.trim();
  if (value === '') return MESSAGES.phoneMissing;
  if (!PHONE_ALLOWED_PATTERN.test(value)) return MESSAGES.phoneCharacters;
  const digits = value.replace(/[^0-9]/g, '').length;
  if (digits < PHONE_MIN_DIGITS || digits > PHONE_MAX_DIGITS) return MESSAGES.phoneDigitCount;
  return null;
}

export function validateEmail(
  raw: string,
  isEmailFormatValid: EmailFormatCheck = matchesHtmlEmailRule,
): string | null {
  const value = raw.trim();
  if (value === '') return MESSAGES.emailMissing;
  if (!isEmailFormatValid(value)) return MESSAGES.emailFormat;
  return null;
}

/**
 * Egy mező ellenőrzése. Az inaktív elérhetőségi mező (a nem választott csatornáé)
 * mindig érvényes, így kimarad az ellenőrzésből.
 */
export function validateField(
  field: FieldKey,
  values: InquiryValues,
  isEmailFormatValid: EmailFormatCheck = matchesHtmlEmailRule,
): string | null {
  switch (field) {
    case 'service':
      return isService(values.service) ? null : MESSAGES.serviceMissing;
    case 'settlement':
      return normalizeText(values.settlement) === '' ? MESSAGES.settlementMissing : null;
    case 'channel':
      return isChannel(values.channel) ? null : MESSAGES.channelMissing;
    case 'phone':
      return activeContactField(values.channel) === 'phone' ? validatePhone(values.phone) : null;
    case 'email':
      return activeContactField(values.channel) === 'email'
        ? validateEmail(values.email, isEmailFormatValid)
        : null;
  }
}

export function validateInquiry(
  values: InquiryValues,
  isEmailFormatValid: EmailFormatCheck = matchesHtmlEmailRule,
): FieldError[] {
  const errors: FieldError[] = [];
  for (const field of FIELD_ORDER) {
    const message = validateField(field, values, isEmailFormatValid);
    if (message !== null) errors.push({ field, message });
  }
  return errors;
}

/**
 * Az előnézet sorai: szolgáltatás, település, válaszmód és a hozzá megadott elérhetőség.
 * Csak érvényes adatokra hívandó; az inaktív csatorna elérhetősége nem kerül bele.
 */
export function buildPreviewRows(values: InquiryValues): PreviewRow[] {
  const channel = activeContactField(values.channel);
  if (channel === null) throw new Error('Az előnézethez válaszmód szükséges.');

  const contact: PreviewRow =
    channel === 'phone'
      ? { label: 'Telefonszám', value: normalizeText(values.phone) }
      : { label: 'E-mail-cím', value: values.email.trim() };

  return [
    { label: 'Szolgáltatás', value: values.service },
    { label: 'Település', value: normalizeText(values.settlement) },
    { label: 'Válaszmód', value: CHANNEL_LABELS[channel] },
    contact,
  ];
}
