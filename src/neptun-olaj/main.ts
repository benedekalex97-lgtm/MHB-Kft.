import {
  FOOD_WASTE_SERVICE,
  activeContactField,
  buildPreviewRows,
  validateField,
  validateInquiry,
  type EmailFormatCheck,
  type FieldKey,
  type InquiryValues,
} from './inquiry';

/**
 * Bemutató: az űrlap adatai csak ennek az oldalnak a memóriájában (a mezőkben) élnek.
 * Nincs hálózati kérés, URL-módosítás, naplózás vagy böngészőtárolás.
 */

function element<T extends HTMLElement>(id: string, type: { new (): T }): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Hiányzó elem: #${id}`);
  return found;
}

interface FieldUi {
  /** Az ARIA-állapotot kapó vezérlők (rádiócsoportnál mindkét rádió). */
  controls: HTMLElement[];
  error: HTMLElement;
  wrapper: HTMLElement;
  /** Állandó leírások (pl. súgó), amelyek mellé a hibaüzenet kerül. */
  baseDescribedBy: string[];
  focusTarget: () => HTMLElement;
}

function init(): void {
  const form = element('inquiry-form', HTMLFormElement);
  const sectionTitle = element('egyeztetes-cim', HTMLHeadingElement);
  const editPanel = element('inquiry-edit', HTMLDivElement);
  const previewPanel = element('inquiry-preview', HTMLDivElement);
  const previewTitle = element('preview-cim', HTMLHeadingElement);
  const previewList = element('preview-list', HTMLDListElement);
  const previewButton = element('preview-button', HTMLButtonElement);
  const editButton = element('edit-button', HTMLButtonElement);

  const service = element('szolgaltatas', HTMLSelectElement);
  const settlement = element('telepules', HTMLInputElement);
  const phoneRadio = element('valaszmod-telefon', HTMLInputElement);
  const emailRadio = element('valaszmod-email', HTMLInputElement);
  const phone = element('telefon', HTMLInputElement);
  const email = element('email', HTMLInputElement);
  const phoneField = element('telefon-mezo', HTMLDivElement);
  const emailField = element('email-mezo', HTMLDivElement);
  const radios = [phoneRadio, emailRadio];

  const fieldWrapper = (control: HTMLElement): HTMLElement => {
    const wrapper = control.closest<HTMLElement>('.field');
    if (!wrapper) throw new Error('Hiányzó mezőkeret');
    return wrapper;
  };

  const fields: Record<FieldKey, FieldUi> = {
    service: {
      controls: [service],
      error: element('szolgaltatas-hiba', HTMLParagraphElement),
      wrapper: fieldWrapper(service),
      baseDescribedBy: [],
      focusTarget: () => service,
    },
    settlement: {
      controls: [settlement],
      error: element('telepules-hiba', HTMLParagraphElement),
      wrapper: fieldWrapper(settlement),
      baseDescribedBy: [],
      focusTarget: () => settlement,
    },
    channel: {
      controls: radios,
      error: element('valaszmod-hiba', HTMLParagraphElement),
      wrapper: fieldWrapper(phoneRadio),
      baseDescribedBy: [],
      focusTarget: () => radios.find((radio) => radio.checked) ?? phoneRadio,
    },
    phone: {
      controls: [phone],
      error: element('telefon-hiba', HTMLParagraphElement),
      wrapper: phoneField,
      baseDescribedBy: ['telefon-sugo'],
      focusTarget: () => phone,
    },
    email: {
      controls: [email],
      error: element('email-hiba', HTMLParagraphElement),
      wrapper: emailField,
      baseDescribedBy: [],
      focusTarget: () => email,
    },
  };

  /** Mezők, amelyeknél épp hibaüzenet látszik – ezeket gépelés közben újraellenőrizzük. */
  const shownErrors = new Set<FieldKey>();

  // Szabványos HTML e-mail-formátum-ellenőrzés egy leválasztott type="email" mezővel.
  const emailProbe = document.createElement('input');
  emailProbe.type = 'email';
  const isEmailFormatValid: EmailFormatCheck = (value) => {
    emailProbe.value = value;
    return !emailProbe.validity.typeMismatch;
  };

  const readValues = (): InquiryValues => ({
    service: service.value,
    settlement: settlement.value,
    channel: radios.find((radio) => radio.checked)?.value ?? '',
    phone: phone.value,
    email: email.value,
  });

  const renderFieldError = (key: FieldKey, message: string | null): void => {
    const ui = fields[key];
    ui.error.textContent = message ?? '';
    ui.error.hidden = message === null;
    ui.wrapper.classList.toggle('field--invalid', message !== null);

    const describedBy = message === null ? ui.baseDescribedBy : [...ui.baseDescribedBy, ui.error.id];
    for (const control of ui.controls) {
      if (message === null) control.removeAttribute('aria-invalid');
      else control.setAttribute('aria-invalid', 'true');
      if (describedBy.length > 0) control.setAttribute('aria-describedby', describedBy.join(' '));
      else control.removeAttribute('aria-describedby');
    }

    if (message === null) shownErrors.delete(key);
    else shownErrors.add(key);
  };

  const refreshShownError = (key: FieldKey): void => {
    if (shownErrors.has(key)) renderFieldError(key, validateField(key, readValues(), isEmailFormatValid));
  };

  /** Csak a választott csatorna elérhetőségi mezője látszik; az inaktív kimarad az ellenőrzésből. */
  const syncChannel = (): void => {
    const active = activeContactField(readValues().channel);
    phoneField.hidden = active !== 'phone';
    emailField.hidden = active !== 'email';
    if (active !== 'phone') renderFieldError('phone', null);
    if (active !== 'email') renderFieldError('email', null);
    refreshShownError('channel');
  };

  const showEditor = (): void => {
    previewPanel.hidden = true;
    previewList.replaceChildren();
    editPanel.hidden = false;
  };

  const focusWithScroll = (target: HTMLElement): void => {
    target.scrollIntoView({ block: 'start' });
    target.focus({ preventScroll: true });
  };

  const showPreview = (values: InquiryValues): void => {
    const rows = buildPreviewRows(values).map(({ label, value }) => {
      const row = document.createElement('div');
      row.className = 'preview__row';
      const term = document.createElement('dt');
      term.textContent = label;
      const detail = document.createElement('dd');
      detail.textContent = value; // mindig szövegként, sosem HTML-ként
      row.append(term, detail);
      return row;
    });
    previewList.replaceChildren(...rows);
    editPanel.hidden = true;
    previewPanel.hidden = false;
    focusWithScroll(previewTitle);
  };

  /** Mindkét egyeztetési gomb ide vezet: szerkesztési nézet, fókusz a szakasz címén. */
  const openEditor = (preselectService?: string): void => {
    if (preselectService !== undefined) {
      service.value = preselectService;
      refreshShownError('service');
    }
    showEditor();
    focusWithScroll(sectionTitle);
  };

  form.addEventListener('submit', (event) => {
    // Kattintás és Enter esetén sem történik küldés: csak az előnézet nyílik meg.
    event.preventDefault();
    const values = readValues();
    const errors = validateInquiry(values, isEmailFormatValid);

    for (const key of Object.keys(fields) as FieldKey[]) {
      renderFieldError(key, errors.find((error) => error.field === key)?.message ?? null);
    }

    const [firstError] = errors;
    if (firstError) {
      fields[firstError.field].focusTarget().focus();
      return;
    }
    showPreview(values);
  });

  service.addEventListener('change', () => refreshShownError('service'));
  settlement.addEventListener('input', () => refreshShownError('settlement'));
  phone.addEventListener('input', () => refreshShownError('phone'));
  email.addEventListener('input', () => refreshShownError('email'));
  for (const radio of radios) radio.addEventListener('change', syncChannel);

  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-cta]')) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      openEditor(link.dataset.cta === 'food-waste' ? FOOD_WASTE_SERVICE : undefined);
    });
  }

  editButton.addEventListener('click', () => {
    showEditor();
    service.focus();
  });

  // Az inicializálás előtt megadott értékekhez igazodunk, majd engedélyezzük az előnézetet.
  syncChannel();
  previewButton.disabled = false;
  form.dataset.ready = 'true';
}

init();
