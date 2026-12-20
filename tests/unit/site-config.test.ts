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

  it('a régi napraforgó- és pálmaolaj-cím tartósan az étolajoldalra irányít', () => {
    const map = Object.fromEntries(vercel.redirects.map((rule) => [rule.source, rule.destination]));
    for (const old of ['/napraforgo-olaj-ertekesites', '/palma-olaj-ertekesites']) {
      expect(map[old]).toBe('/etolaj-ertekesites/');
      expect(map[`${old}/`]).toBe('/etolaj-ertekesites/');
    }
    expect(vercel.redirects.every((rule) => rule.permanent)).toBe(true);
  });

  it('a régi oldal többi szolgáltatás-címe valódi oldal, nem átirányítás', () => {
    const sources = vercel.redirects.map((rule) => rule.source.replace(/\/$/, ''));
    for (const path of ['hasznalt-etolaj-elszallitas', 'etelmaradek-elszallitas', 'zsirfogo-tisztitas']) {
      expect(sources).not.toContain(`/${path}`);
      expect(pages).toHaveProperty(path);
    }
  });

  it('minden átirányítás létező oldalra mutat', () => {
    for (const rule of vercel.redirects) {
      const target = rule.destination.split('#')[0]!.replace(/^\/|\/$/g, '');
      expect(target === '' || target in pages).toBe(true);
    }
  });

  it('a sitemap minden nyilvános oldalt tartalmaz', () => {
    const sitemap = readFileSync(new URL('../../public/sitemap.xml', import.meta.url), 'utf8');
    for (const key of Object.keys(pages)) {
      if (key === '404') continue;
      const path = key === 'index' ? '' : `${key}/`;
      expect(sitemap).toContain(`<loc>https://neptunolaj.hu/${path}</loc>`);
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
