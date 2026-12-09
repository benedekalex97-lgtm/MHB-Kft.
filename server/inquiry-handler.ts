import { buildInquiryEmail, coerceInquiry, validateInquiry, type FieldError } from '../src/shared/inquiry.js';

/**
 * A megkeresés fogadása: ellenőrzés a közös szabályokkal, majd e-mail a Resend API-n át.
 * Személyes adatot nem naplóz és nem tárol; hibánál csak állapotkódot ír a naplóba.
 */

export interface InquiryEnv {
  RESEND_API_KEY?: string;
  /** Feladó, ellenőrzött domainről, pl. "Neptun Olaj weboldal <weboldal@neptunolaj.hu>". */
  MAIL_FROM?: string;
  /** Címzett(ek) vesszővel elválasztva; alapértelmezés: info@neptunolaj.hu. */
  MAIL_TO?: string;
}

export type InquiryResponseBody =
  | { ok: true }
  | { ok: false; code: 'invalid'; errors: FieldError[] }
  | { ok: false; code: 'bad_request' | 'not_configured' | 'send_failed' | 'method_not_allowed' };

export const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const DEFAULT_RECIPIENT = 'info@neptunolaj.hu';
const MAX_BODY_BYTES = 16 * 1024;
const SEND_TIMEOUT_MS = 10_000;

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
type Logger = (message: string) => void;

function json(status: number, body: InquiryResponseBody): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function handleInquiry(
  request: Request,
  env: InquiryEnv,
  fetchImpl: Fetch = fetch,
  log: Logger = () => {},
): Promise<Response> {
  if (request.method !== 'POST') {
    const response = json(405, { ok: false, code: 'method_not_allowed' });
    response.headers.set('Allow', 'POST');
    return response;
  }

  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return json(400, { ok: false, code: 'bad_request' });
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return json(400, { ok: false, code: 'bad_request' });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(400, { ok: false, code: 'bad_request' });
  }

  // Rejtett csapdamező: ember nem tölti ki. Robotnak sikert jelzünk, de nem küldünk semmit.
  const trap = (payload as Record<string, unknown> | null)?.website;
  if (typeof trap === 'string' && trap.trim() !== '') {
    return json(200, { ok: true });
  }

  const values = coerceInquiry(payload);
  const errors = validateInquiry(values);
  if (errors.length > 0) {
    return json(422, { ok: false, code: 'invalid', errors });
  }

  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.MAIL_FROM?.trim();
  if (!apiKey || !from) {
    log('Megkeresés: az e-mail-küldés nincs beállítva (RESEND_API_KEY, MAIL_FROM).');
    return json(503, { ok: false, code: 'not_configured' });
  }

  const to = (env.MAIL_TO?.trim() || DEFAULT_RECIPIENT)
    .split(',')
    .map((address) => address.trim())
    .filter(Boolean);
  const email = buildInquiryEmail(values);

  try {
    const response = await fetchImpl(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        subject: email.subject,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) {
      log(`Megkeresés: az e-mail-szolgáltató ${response.status} kóddal utasította el a küldést.`);
      return json(502, { ok: false, code: 'send_failed' });
    }
  } catch {
    log('Megkeresés: az e-mail-szolgáltató nem érhető el.');
    return json(502, { ok: false, code: 'send_failed' });
  }

  return json(200, { ok: true });
}
