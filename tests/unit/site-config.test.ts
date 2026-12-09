import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, expandIncludes, pages } from '../../vite.config';

const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
  redirects: { source: string; destination: string; permanent: boolean }[];
  headers: { source: string; headers: { key: string; value: string }[] }[];
};

describe('vercel.json', () => {
  it('a CSP fejléc megegyezik a buildbe kerülővel, kiegészítve a frame-ancestors szabállyal', () => {
    const csp = vercel.headers
      .find((rule) => rule.source === '/(.*)')
      ?.headers.find((header) => header.key === 'Content-Security-Policy')?.value;
    expect(csp).toBe(`${contentSecurityPolicy}; frame-ancestors 'none'`);
  });

  it('a régi oldal címei tartósan átirányítanak', () => {
    const map = Object.fromEntries(vercel.redirects.map((rule) => [rule.source, rule.destination]));
    expect(map['/napraforgo-olaj-ertekesites/']).toBe('/#napraforgoolaj');
    expect(map['/palma-olaj-ertekesites/']).toBe('/#palmaolaj');
    expect(map['/hasznalt-etolaj-elszallitas/']).toBe('/#hasznalt-sutoolaj');
    expect(map['/zsirfogo-tisztitas/']).toBe('/#zsirfogo');
    expect(vercel.redirects.every((rule) => rule.permanent)).toBe(true);
  });

  it('az átirányítások célhorgonyai léteznek a főoldalon', () => {
    const home = readFileSync(pages.index, 'utf8');
    for (const rule of vercel.redirects) {
      const hash = rule.destination.split('#')[1];
      if (hash) expect(home).toContain(`id="${hash}"`);
    }
  });
});

describe('oldalak és include-ok', () => {
  it('minden belépő HTML létezik', () => {
    for (const file of Object.values(pages)) expect(existsSync(file)).toBe(true);
  });

  it('kibontja az egymásba ágyazott include-okat', () => {
    const html = expandIncludes('<!-- @include header.html -->');
    expect(html).toContain('class="site-header"');
    expect(html).toContain('<svg');
    expect(html).not.toContain('@include');
  });

  it('nem enged a partials mappán kívülre', () => {
    expect(() => expandIncludes('<!-- @include ../index.html -->')).toThrow(/kívülre/);
  });
});
