# Neptun Olaj (MHB Kft.) – weboldal

A neptunolaj.hu új weboldala: étolaj-beszerzés, használt sütőolaj és ételmaradék elszállítása,
zsírfogótisztítás vendéglátóhelyeknek. Vite + TypeScript, keretrendszer nélkül, többoldalas
statikus buildként, egyetlen szerverfüggvénnyel (megkeresés küldése e-mailben).

Élesítés, ügyfél-jóváhagyás és képjavaslatok: [docs/elesites.md](docs/elesites.md).

## Oldalak

| Útvonal                         | Forrás                                       | Mi ez                         |
| ------------------------------- | -------------------------------------------- | ----------------------------- |
| `/`                             | `src/index.html`                             | Főoldal: a három üzletág      |
| `/etolaj-ertekesites/`          | `src/etolaj-ertekesites/index.html`          | 1. üzletág: étolaj            |
| `/hasznalt-etolaj-elszallitas/` | `src/hasznalt-etolaj-elszallitas/index.html` | 2. üzletág: használt sütőolaj |
| `/etelmaradek-elszallitas/`     | `src/etelmaradek-elszallitas/index.html`     | 3. üzletág: ételmaradék       |
| `/zsirfogo-tisztitas/`          | `src/zsirfogo-tisztitas/index.html`          | Kiegészítő: zsírfogó          |
| `/adatkezeles/`                 | `src/adatkezeles/index.html`                 | Adatkezelési tájékoztató      |
| `/impresszum/`                  | `src/impresszum/index.html`                  | Impresszum                    |
| (minden más)                    | `src/404.html`                               |                               |
| `POST /api/megkereses`          | `api/megkereses.ts` → `server/inquiry-handler.ts` |                          |

A régi `/napraforgo-olaj-ertekesites/` és `/palma-olaj-ertekesites/` címek 301-gyel az
`/etolaj-ertekesites/` oldalra mutatnak (`vercel.json`).

Közös elemek: `src/partials/` (fejléc, lábléc, `<head>`, megkeresés-űrlap, szolgáltatáskártyák,
SVG-ikonok). Az oldalakban `<!-- @include fajl.html -->` hivatkozik rájuk; a Vite build bontja ki őket.
Minden szolgáltatásoldalon ott az űrlap; a `<body data-pillar="…">` jelöli be előre az oldal
szolgáltatását (`etolaj`, `hasznalt-olaj`, `etelmaradek`, `zsirfogo`).
Új oldal: mappa az `src/` alatt egy `index.html`-lel, és egy sor a `vite.config.ts` `pages` listájába.

## Indítás

```bash
npm ci
npm run dev        # http://localhost:5173
npm run build      # statikus kimenet: dist/
npm run preview    # a build kiszolgálása: http://localhost:4173
```

A fejlesztői és az előnézeti szerver az `/api/megkereses` végpontot is kiszolgálja ugyanazzal a
kezelővel, mint a Vercel. E-mail csak akkor megy ki, ha a `.env.local` fájlban be vannak állítva a
lenti változók; enélkül a végpont `503 not_configured` választ ad (az űrlap ilyenkor hibát jelez,
és a telefonszámot ajánlja).

## Környezeti változók (Vercel → Project → Settings → Environment Variables)

| Név              | Kötelező | Példa                                                 |
| ---------------- | -------- | ----------------------------------------------------- |
| `RESEND_API_KEY` | igen     | a Resend fiókban létrehozott kulcs (titkos)           |
| `MAIL_FROM`      | igen     | `Neptun Olaj weboldal <weboldal@neptunolaj.hu>`       |
| `MAIL_TO`        | nem      | `info@neptunolaj.hu` (ez az alapértelmezés; vesszővel több cím) |

A `MAIL_FROM` domainjét a Resendben ellenőrizni kell (DNS-rekordok), különben a küldés `502 send_failed`.

## Ellenőrzés

```bash
npm run typecheck     # TypeScript (böngésző + Node)
npm run lint          # ESLint (a böngészős kódban a console tiltott)
npm run test          # Vitest: ellenőrzés, szerverkezelő, vercel.json, include-ok
npm run test:e2e      # Playwright: elrendezés 320–1440 px, űrlap, adatvédelem, axe
npm run check         # mind a fenti, sorban
npm run golive-check  # a dist/ átnézése élesítés előtt (kitöltendő adatok, tiltott állítások)
npm run assets        # og.png és apple-touch-icon.png újragenerálása
```

## Adatvédelem és biztonság

- Nincs süti, mérés, külső betűtípus vagy külső szkript. A betűk a `@fontsource` csomagokból jönnek.
- Névtelen mérési események kerülnek a `window.dataLayer` tömbbe (megkeresés, hívás, e-mail,
  CTA), de ezek a böngészőből sehová nem jutnak el, amíg nincs címkekezelő. Bekötése: `docs/meres.md`.
- CSP: minden erőforrás csak a saját domainről; küldés csak a saját `/api/megkereses` végpontra
  (`connect-src 'self'`); űrlap nem navigálhat el (`form-action 'none'`). Élesben a `vercel.json`
  fejlécei adják, kiegészítve a `frame-ancestors 'none'` szabállyal.
- Az űrlap adatai csak a kérés törzsébe kerülnek (nem a címsorba, nem a böngésző tárolóiba),
  a visszaigazolás szövegként jeleníti meg őket. A szerver nem naplóz személyes adatot.
- Rejtett csapdamező a robotok ellen; a szerver ugyanazokkal a szabályokkal ellenőriz, mint a böngésző.

## Tényállítások

Az oldal csak az ügyfél jelenlegi oldaláról átvett, nem vitatott állításokat használja, óvatos
megfogalmazásban. Kimaradt: a lejárt akció, az alapítási év / tapasztalat évszáma, díjmentesség,
árak, válaszidők, kapacitás, „100% magyar”, engedélyek, partnerek, referenciák, közös fuvar. A két
térség (Budapest és környéke, Balaton térsége) csak az ételmaradéknál szerepel. A jóváhagyandó
állítások listája: [docs/elesites.md](docs/elesites.md#ügyfél-jóváhagyás).
