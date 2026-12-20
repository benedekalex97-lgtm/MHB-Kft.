import { describe, expect, it, vi } from 'vitest';
import { RESEND_ENDPOINT, handleInquiry, type InquiryEnv } from '../../server/inquiry-handler';

const env: InquiryEnv = { RESEND_API_KEY: 're_test', MAIL_FROM: 'Weboldal <weboldal@neptunolaj.hu>' };

const body = {
  services: ['Ételmaradék-elszállítás'],
  settlement: 'Balatonfüred',
  name: 'Nagy Péter',
  business: 'Parti Bisztró',
  channel: 'email',
  phone: '',
  email: 'peter@pelda.hu',
  note: '',
  consent: true,
  website: '',
};

function post(payload: unknown, contentType = 'application/json'): Request {
  return new Request('https://neptunolaj.hu/api/megkereses', {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
}

function okFetch() {
  return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async () => new Response('{"id":"x"}', { status: 200 }),
  );
}

describe('handleInquiry', () => {
  it('érvényes megkeresést elküld a Resenden át', async () => {
    const fetchImpl = okFetch();
    const response = await handleInquiry(post(body), env, fetchImpl);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(fetchImpl).toHaveBeenCalledOnce();

    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe(RESEND_ENDPOINT);
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer re_test');
    const sent = JSON.parse(String(init?.body));
    expect(sent).toMatchObject({
      from: 'Weboldal <weboldal@neptunolaj.hu>',
      to: ['info@neptunolaj.hu'],
      subject: 'Új megkeresés: Ételmaradék-elszállítás – Balatonfüred',
      reply_to: 'peter@pelda.hu',
    });
    expect(sent.text).toContain('Vendéglátóhely: Parti Bisztró');
  });

  it('a MAIL_TO több címzettet is elfogad', async () => {
    const fetchImpl = okFetch();
    await handleInquiry(post(body), { ...env, MAIL_TO: 'a@pelda.hu, b@pelda.hu' }, fetchImpl);
    expect(JSON.parse(String(fetchImpl.mock.calls[0]![1]?.body)).to).toEqual(['a@pelda.hu', 'b@pelda.hu']);
  });

  it('hibás adatnál 422-t ad mezőnkénti hibákkal, és nem küld', async () => {
    const fetchImpl = okFetch();
    const response = await handleInquiry(post({ ...body, email: 'rossz', consent: false }), env, fetchImpl);
    expect(response.status).toBe(422);
    const json = await response.json();
    expect(json.errors.map((error: { field: string }) => error.field)).toEqual(['email', 'consent']);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('a kitöltött csapdamezőre sikert jelez, de nem küld', async () => {
    const fetchImpl = okFetch();
    const response = await handleInquiry(post({ ...body, website: 'http://spam.example' }), env, fetchImpl);
    expect(response.status).toBe(200);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    ['nem JSON típus', post(body, 'text/plain')],
    ['hibás JSON', post('{nem json')],
    ['túl nagy kérés', post({ ...body, note: 'x'.repeat(20_000) })],
  ])('400: %s', async (_name, request) => {
    const response = await handleInquiry(request, env, okFetch());
    expect(response.status).toBe(400);
  });

  it('csak POST-ot fogad', async () => {
    const response = await handleInquiry(new Request('https://neptunolaj.hu/api/megkereses'), env, okFetch());
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
  });

  it('beállítás nélkül 503-at ad, és személyes adat nélkül naplóz', async () => {
    const log = vi.fn();
    const response = await handleInquiry(post(body), {}, okFetch(), log);
    expect(response.status).toBe(503);
    expect(log).toHaveBeenCalledOnce();
    expect(String(log.mock.calls[0]![0])).not.toMatch(/Nagy|peter|Balatonfüred/);
  });

  it('a szolgáltató hibájánál vagy elérhetetlenségénél 502-t ad, személyes adat naplózása nélkül', async () => {
    const log = vi.fn();
    const rejected = vi.fn(async () => new Response('{}', { status: 403 }));
    expect((await handleInquiry(post(body), env, rejected, log)).status).toBe(502);

    const offline = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    expect((await handleInquiry(post(body), env, offline, log)).status).toBe(502);
    for (const [message] of log.mock.calls) expect(String(message)).not.toMatch(/Nagy|peter|Balatonfüred/);
  });
});
