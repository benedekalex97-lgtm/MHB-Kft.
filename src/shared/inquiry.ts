/**
 * Neptun Olaj – megkeresés: mezők, ellenőrzés és az e-mail tartalma.
 * A böngésző és a szerveroldali függvény (api/megkereses.ts) ugyanezt használja,
 * így a két oldal ugyanazokat a szabályokat és hibaüzeneteket alkalmazza.
 */

export const SERVICES = [
  'Étolaj-beszerzés',
  'Használt sütőolaj elszállítása',
  'Ételmaradék-elszállítás',
  'Zsírfogótisztítás',
] as const;

export type Service = (typeof SERVICES)[number];

/**
 * Üzletágak és kiegészítő szolgáltatás: az oldalak (`<body data-pillar>`), a CTA-k
 * (`data-cta`) és a mérési események ezekkel a rövid kulcsokkal hivatkoznak a szolgáltatásra.
 */
export const PILLAR_SERVICES = {
  etolaj: 'Étolaj-beszerzés',
  'hasznalt-olaj': 'Használt sütőolaj elszállítása',
  etelmaradek: 'Ételmaradék-elszállítás',
  zsirfogo: 'Zsírfogótisztítás',
} as const satisfies Record<string, Service>;

export type PillarKey = keyof typeof PILLAR_SERVICES;

export function isPillarKey(value: string | undefined): value is PillarKey {
  return value !== undefined && Object.hasOwn(PILLAR_SERVICES, value);
}

/** Szolgáltatás → rövid kulcs (a mérési eseményekhez). */
export function pillarKeyOf(service: Service): PillarKey {
  const entry = Object.entries(PILLAR_SERVICES).find(([, value]) => value === service);
  if (!entry) throw new Error(`Ismeretlen szolgáltatás: ${service}`);
  return entry[0] as PillarKey;
}

export const CHANNEL_LABELS = {
  phone: 'Visszahívást kérek',
  email: 'E-mailben kérek választ',
} as const;

export type Channel = keyof typeof CHANNEL_LABELS;

export interface InquiryValues {
  /** A bejelölt szolgáltatások (legalább egy). */
  services: string[];
  settlement: string;
  name: string;
  business: string;
  channel: string;
  phone: string;
  email: string;
  note: string;
  consent: boolean;
}

export type FieldKey = keyof InquiryValues;

/** A mezők sorrendje az űrlapon – az első hibás mező kapja a fókuszt. */
export const FIELD_ORDER: readonly FieldKey[] = [
  'services',
  'settlement',
  'name',
  'business',
  'channel',
  'phone',
  'email',
  'note',
  'consent',
];

export const LIMITS = {
  settlement: 100,
  name: 100,
  business: 120,
  phone: 30,
  email: 254,
  note: 1000,
} as const;

export interface FieldError {
  field: FieldKey;
  message: string;
}

export interface SummaryRow {
  label: string;
  value: string;
}

export type EmailFormatCheck = (value: string) => boolean;

export const MESSAGES = {
  servicesMissing: 'Jelölje be, miben segíthetünk.',
  settlementMissing: 'Adja meg a település nevét.',
  settlementTooLong: `A település neve legfeljebb ${LIMITS.settlement} karakter lehet.`,
  nameMissing: 'Adja meg a nevét.',
  nameTooLong: `A név legfeljebb ${LIMITS.name} karakter lehet.`,
  businessTooLong: `A vendéglátóhely neve legfeljebb ${LIMITS.business} karakter lehet.`,
  channelMissing: 'Válassza ki, hogyan kér választ.',
  phoneMissing: 'Adja meg a telefonszámot.',
  phoneCharacters:
    'A telefonszámban csak számjegy, szóköz, zárójel, kötőjel és az elején pluszjel szerepelhet.',
  phoneDigitCount: 'A telefonszám 7–15 számjegyből álljon.',
  emailMissing: 'Adja meg az e-mail-címet.',
  emailFormat: 'Adjon meg érvényes e-mail-címet, például: nev@pelda.hu.',
  noteTooLong: `A megjegyzés legfeljebb ${LIMITS.note} karakter lehet.`,
  consentMissing: 'A küldéshez jelölje be, hogy elolvasta az adatkezelési tájékoztatót.',
} as const;

/**
 * A HTML szabvány „valid e-mail address” szabálya – ugyanaz, amit a böngésző
 * `type="email"` mezője alkalmaz. A böngészőben a DOM-os ellenőrzés fut,
 * a szerveren és a tesztekben ez.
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

/**
 * Az érvényes, bejelölt szolgáltatások a lista szerinti sorrendben, ismétlés nélkül.
 * Ismeretlen érték esetén üres, így a mező hibát jelez.
 */
export function selectedServices(values: readonly string[]): Service[] {
  if (!values.every(isService)) return [];
  return SERVICES.filter((service) => values.includes(service));
}

/** Szóközök levágása és belső szóközök (sortörések is) összevonása. */
export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Többsoros szöveg: sorvégek egységesítése, felesleges üres sorok nélkül. */
export function normalizeMultiline(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[^\S\n]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Az aktuálisan választott válaszmódhoz tartozó elérhetőségi mező, ha van. */
export function activeContactField(channel: string): Channel | null {
  return isChannel(channel) ? channel : null;
}

export function validatePhone(raw: string): string | null {
  const value = raw.trim();
  if (value === '') return MESSAGES.phoneMissing;
  if (value.length > LIMITS.phone || !PHONE_ALLOWED_PATTERN.test(value)) return MESSAGES.phoneCharacters;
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
  if (value.length > LIMITS.email || !isEmailFormatValid(value)) return MESSAGES.emailFormat;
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
    case 'services':
      return selectedServices(values.services).length > 0 ? null : MESSAGES.servicesMissing;
    case 'settlement': {
      const value = normalizeText(values.settlement);
      if (value === '') return MESSAGES.settlementMissing;
      return value.length > LIMITS.settlement ? MESSAGES.settlementTooLong : null;
    }
    case 'name': {
      const value = normalizeText(values.name);
      if (value === '') return MESSAGES.nameMissing;
      return value.length > LIMITS.name ? MESSAGES.nameTooLong : null;
    }
    case 'business':
      return normalizeText(values.business).length > LIMITS.business ? MESSAGES.businessTooLong : null;
    case 'channel':
      return isChannel(values.channel) ? null : MESSAGES.channelMissing;
    case 'phone':
      return activeContactField(values.channel) === 'phone' ? validatePhone(values.phone) : null;
    case 'email':
      return activeContactField(values.channel) === 'email'
        ? validateEmail(values.email, isEmailFormatValid)
        : null;
    case 'note':
      return normalizeMultiline(values.note).length > LIMITS.note ? MESSAGES.noteTooLong : null;
    case 'consent':
      return values.consent === true ? null : MESSAGES.consentMissing;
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
 * A megkeresés tartalma sorokként (visszaigazoláshoz és az e-mailhez).
 * Csak érvényes adatokra hívandó; az inaktív csatorna elérhetősége nem kerül bele.
 */
export function buildSummaryRows(values: InquiryValues): SummaryRow[] {
  const channel = activeContactField(values.channel);
  if (channel === null) throw new Error('A megkereséshez válaszmód szükséges.');

  const rows: SummaryRow[] = [
    { label: 'Szolgáltatás', value: selectedServices(values.services).join(', ') },
    { label: 'Település', value: normalizeText(values.settlement) },
    { label: 'Név', value: normalizeText(values.name) },
  ];
  const business = normalizeText(values.business);
  if (business !== '') rows.push({ label: 'Vendéglátóhely', value: business });
  rows.push({ label: 'Válaszmód', value: CHANNEL_LABELS[channel] });
  rows.push(
    channel === 'phone'
      ? { label: 'Telefonszám', value: normalizeText(values.phone) }
      : { label: 'E-mail-cím', value: values.email.trim() },
  );
  const note = normalizeMultiline(values.note);
  if (note !== '') rows.push({ label: 'Megjegyzés', value: note });
  return rows;
}

export interface InquiryEmail {
  subject: string;
  text: string;
  replyTo: string | null;
}

/** A Neptun Olajnak küldött értesítő e-mail (csak szöveg, HTML nélkül). */
export function buildInquiryEmail(values: InquiryValues): InquiryEmail {
  const rows = buildSummaryRows(values);
  const services = selectedServices(values.services).join(', ');
  const subject = normalizeText(`Új megkeresés: ${services} – ${normalizeText(values.settlement)}`);
  const body = rows
    .map(({ label, value }) => (value.includes('\n') ? `${label}:\n${value}` : `${label}: ${value}`))
    .join('\n');
  return {
    subject,
    text: `Új megkeresés érkezett a neptunolaj.hu űrlapjáról.\n\n${body}\n`,
    replyTo: activeContactField(values.channel) === 'email' ? values.email.trim() : null,
  };
}

/** Ismeretlen bemenet (pl. a szerverre érkező JSON) biztonságos átalakítása. */
export function coerceInquiry(input: unknown): InquiryValues {
  const source = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {};
  const text = (key: string): string => {
    const value = source[key];
    return typeof value === 'string' ? value : '';
  };
  // A korábbi, egyetlen szolgáltatást küldő űrlap (`service`) is érthető maradjon.
  const services = Array.isArray(source.services)
    ? source.services.filter((value): value is string => typeof value === 'string').slice(0, SERVICES.length * 2)
    : typeof source.service === 'string'
      ? [source.service]
      : [];
  return {
    services,
    settlement: text('settlement'),
    name: text('name'),
    business: text('business'),
    channel: text('channel'),
    phone: text('phone'),
    email: text('email'),
    note: text('note'),
    consent: source.consent === true,
  };
}
