/**
 * Neptun Olaj – közös szkript minden oldalra: mobilmenü, és ha van az oldalon, a megkeresés.
 * Személyes adat nem kerül a címsorba, a tárolókba vagy a konzolra; a küldés egyetlen
 * azonos eredetű JSON-kérés az /api/megkereses végpontra.
 */
import {
  FIELD_ORDER,
  FOOD_WASTE_SERVICE,
  buildSummaryRows,
  validateField,
  type FieldError,
  type FieldKey,
  type InquiryValues,
} from '../shared/inquiry';

document.documentElement.classList.add('js');

/* --- Mobilmenü ------------------------------------------------------------------ */

function initMenu(): void {
  const toggle = document.querySelector<HTMLButtonElement>('.menu-toggle');
  const nav = document.getElementById('fo-navigacio');
  if (!toggle || !nav) return;

  const setOpen = (open: boolean, returnFocus = false): void => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    if (!open && returnFocus) toggle.focus();
  };

  toggle.addEventListener('click', () => {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  nav.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) setOpen(false, true);
  });

  document.addEventListener('click', (event) => {
    if (!nav.classList.contains('is-open')) return;
    const target = event.target as Node;
    if (!nav.contains(target) && !toggle.contains(target)) setOpen(false);
  });

  // Asztali szélességen a menü mindig látszik; ott ne maradjon „nyitott” állapot.
  window.matchMedia('(min-width: 1024px)').addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });
}

/* --- Megkeresés ------------------------------------------------------------------- */

const ENDPOINT = '/api/megkereses';
const REQUEST_TIMEOUT_MS = 15000;

const FIELD_IDS: Record<FieldKey, string> = {
  service: 'szolgaltatas',
  settlement: 'telepules',
  name: 'nev',
  business: 'vendeglatohely',
  channel: 'valaszmod',
  phone: 'telefon',
  email: 'email',
  note: 'megjegyzes',
  consent: 'adatkezeles',
};

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Hiányzó elem: #${id}`);
  return element as T;
}

function initInquiry(): void {
  const form = document.getElementById('inquiry-form') as HTMLFormElement | null;
  if (!form) return;

  const editView = byId<HTMLDivElement>('inquiry-edit');
  const sentView = byId<HTMLDivElement>('inquiry-sent');
  const sentTitle = byId<HTMLHeadingElement>('sent-cim');
  const summary = byId<HTMLDListElement>('sent-summary');
  const newInquiry = byId<HTMLButtonElement>('new-inquiry');
  const sectionTitle = byId<HTMLHeadingElement>('egyeztetes-cim');
  const alertBox = byId<HTMLDivElement>('form-alert');
  const submit = byId<HTMLButtonElement>('submit-button');
  const service = byId<HTMLSelectElement>('szolgaltatas');
  const settlement = byId<HTMLInputElement>('telepules');
  const name = byId<HTMLInputElement>('nev');
  const business = byId<HTMLInputElement>('vendeglatohely');
  const channelPhone = byId<HTMLInputElement>('valaszmod-telefon');
  const channelEmail = byId<HTMLInputElement>('valaszmod-email');
  const phone = byId<HTMLInputElement>('telefon');
  const email = byId<HTMLInputElement>('email');
  const note = byId<HTMLTextAreaElement>('megjegyzes');
  const consent = byId<HTMLInputElement>('adatkezeles');
  const trap = byId<HTMLInputElement>('weboldal');
  const phoneField = byId<HTMLDivElement>('telefon-mezo');
  const emailField = byId<HTMLDivElement>('email-mezo');

  /** Hibák csak az első küldési kísérlet után frissülnek gépelés közben. */
  let attempted = false;
  let busy = false;

  const controlsOf = (field: FieldKey): HTMLElement[] =>
    field === 'channel' ? [channelPhone, channelEmail] : [byId(FIELD_IDS[field])];

  const errorOf = (field: FieldKey): HTMLElement => byId(`${FIELD_IDS[field]}-hiba`);

  const containerOf = (field: FieldKey): HTMLElement | null =>
    form.querySelector<HTMLElement>(`[data-field="${field}"]`);

  const readValues = (): InquiryValues => ({
    service: service.value,
    settlement: settlement.value,
    name: name.value,
    business: business.value,
    channel: channelPhone.checked ? 'phone' : channelEmail.checked ? 'email' : '',
    phone: phone.value,
    email: email.value,
    note: note.value,
    consent: consent.checked,
  });

  /** A böngésző saját e-mail-szabálya: egy leválasztott mezőn ellenőrizzük. */
  const emailProbe = document.createElement('input');
  emailProbe.type = 'email';
  const isEmailFormatValid = (value: string): boolean => {
    emailProbe.value = value;
    return emailProbe.validity.valid;
  };

  const describedBy = (control: HTMLElement, errorId: string, showError: boolean): void => {
    const ids = (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== errorId);
    if (showError) ids.push(errorId);
    if (ids.length > 0) control.setAttribute('aria-describedby', ids.join(' '));
    else control.removeAttribute('aria-describedby');
  };

  const showFieldError = (field: FieldKey, message: string | null): void => {
    const error = errorOf(field);
    error.textContent = message ?? '';
    error.hidden = message === null;
    containerOf(field)?.classList.toggle('field--invalid', message !== null);
    for (const control of controlsOf(field)) {
      if (message === null) control.removeAttribute('aria-invalid');
      else control.setAttribute('aria-invalid', 'true');
      describedBy(control, error.id, message !== null);
    }
  };

  const clearErrors = (): void => {
    for (const field of FIELD_ORDER) showFieldError(field, null);
  };

  const hideAlert = (): void => {
    alertBox.hidden = true;
    alertBox.replaceChildren();
  };

  const showAlert = (title: string, text: string): void => {
    const strong = document.createElement('strong');
    strong.textContent = title;
    const body = document.createElement('span');
    body.append(`${text} `);
    const call = document.createElement('a');
    call.href = 'tel:+3612692216';
    call.textContent = '+36 1 269 2216';
    body.append(call);
    body.append('.');
    alertBox.replaceChildren(strong, body);
    alertBox.hidden = false;
  };

  const focusField = (field: FieldKey): void => {
    const [first] = controlsOf(field);
    const target = field === 'channel' && channelEmail.checked ? channelEmail : first;
    target?.focus();
  };

  const applyErrors = (errors: FieldError[]): void => {
    clearErrors();
    for (const { field, message } of errors) showFieldError(field, message);
  };

  const validateAll = (): FieldError[] => {
    const values = readValues();
    const errors: FieldError[] = [];
    for (const field of FIELD_ORDER) {
      const message = validateField(field, values, isEmailFormatValid);
      if (message !== null) errors.push({ field, message });
    }
    return errors;
  };

  const syncChannel = (): void => {
    const channel = readValues().channel;
    phoneField.hidden = channel !== 'phone';
    emailField.hidden = channel !== 'email';
    if (channel !== 'phone') showFieldError('phone', null);
    if (channel !== 'email') showFieldError('email', null);
  };

  const revalidate = (field: FieldKey): void => {
    if (!attempted) return;
    showFieldError(field, validateField(field, readValues(), isEmailFormatValid));
  };

  for (const field of FIELD_ORDER) {
    for (const control of controlsOf(field)) {
      const eventName = control instanceof HTMLInputElement && (control.type === 'radio' || control.type === 'checkbox')
        ? 'change'
        : 'input';
      control.addEventListener(eventName, () => revalidate(field));
    }
  }

  for (const radio of [channelPhone, channelEmail]) {
    radio.addEventListener('change', () => {
      syncChannel();
      revalidate('channel');
    });
  }

  const setBusy = (value: boolean): void => {
    busy = value;
    submit.disabled = value;
    if (value) submit.setAttribute('aria-busy', 'true');
    else submit.removeAttribute('aria-busy');
  };

  const showSent = (values: InquiryValues): void => {
    const rows = buildSummaryRows(values).map(({ label, value }) => {
      const row = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      row.append(dt, dd);
      return row;
    });
    summary.replaceChildren(...rows);
    editView.hidden = true;
    sentView.hidden = false;
    sentTitle.focus();
  };

  const send = async (values: InquiryValues): Promise<void> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...values, website: trap.value }),
        credentials: 'same-origin',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      });

      if (response.ok) {
        showSent(values);
        return;
      }

      if (response.status === 422) {
        const body = (await response.json().catch(() => null)) as { errors?: FieldError[] } | null;
        const errors = (body?.errors ?? []).filter((error) => FIELD_ORDER.includes(error.field));
        if (errors.length > 0) {
          applyErrors(errors);
          focusField(errors[0]!.field);
          return;
        }
      }

      showAlert(
        'Most nem sikerült elküldeni a megkeresést.',
        'A beírt adatok megmaradtak, próbálja újra pár perc múlva, vagy hívjon minket:',
      );
    } catch {
      showAlert(
        'Nem sikerült kapcsolódni.',
        'Ellenőrizze az internetkapcsolatot és próbálja újra, vagy hívjon minket:',
      );
    } finally {
      window.clearTimeout(timer);
    }
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy) return;
    attempted = true;
    hideAlert();

    const errors = validateAll();
    applyErrors(errors);
    if (errors.length > 0) {
      focusField(errors[0]!.field);
      return;
    }

    setBusy(true);
    void send(readValues()).finally(() => setBusy(false));
  });

  newInquiry.addEventListener('click', () => {
    form.reset();
    attempted = false;
    clearErrors();
    hideAlert();
    syncChannel();
    summary.replaceChildren();
    sentView.hidden = true;
    editView.hidden = false;
    service.focus();
  });

  /** CTA-k: az általános megtartja a beírt adatokat, az ételmaradékos előválaszt. */
  const goToForm = (preselectFoodWaste: boolean): void => {
    if (preselectFoodWaste && !sentView.hidden) newInquiry.click();
    if (preselectFoodWaste) {
      service.value = FOOD_WASTE_SERVICE;
      revalidate('service');
    }
    sectionTitle.scrollIntoView({ block: 'start' });
    (editView.hidden ? sentTitle : service).focus({ preventScroll: true });
  };

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-cta]');
    if (!link) return;
    event.preventDefault();
    goToForm(link.dataset.cta === 'food-waste');
  });

  if (window.location.hash === '#egyeztetes-etelmaradek') {
    service.value = FOOD_WASTE_SERVICE;
  }

  syncChannel();
  submit.disabled = false;
}

initMenu();
initInquiry();
