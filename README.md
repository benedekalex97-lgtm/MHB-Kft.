# AxFlow ügyféldemók – MHB Kft. (Neptun Olaj)

Helyi, prezentálható bemutató oldalak. Vite + TypeScript, keretrendszer nélkül, többoldalas (MPA) buildként.

## Útvonalak

| Útvonal         | Forrás                     | Leírás                                                       |
| --------------- | -------------------------- | ------------------------------------------------------------ |
| `/`             | `src/index.html`           | Alapértelmezett útvonal: a demók listája                     |
| `/neptun-olaj/` | `src/neptun-olaj/`         | Neptun Olaj – étolaj és elszállítás vendéglátóhelyeknek      |

## Indítás

```bash
npm install
npm run dev        # fejlesztői szerver: http://localhost:5173/neptun-olaj/
npm run build      # statikus kimenet a dist/ mappába (relatív útvonalakkal)
npm run preview    # a build kiszolgálása: http://localhost:4173/neptun-olaj/
```

## Ellenőrzés

```bash
npm run typecheck  # TypeScript (böngészős és Node-os konfiguráció)
npm run lint       # ESLint (a demókódban a console tiltott)
npm run test       # Vitest: űrlapellenőrzés és előnézet logikája
npm run test:e2e   # Playwright (Chromium): elrendezés, űrlapút, adatvédelem, axe
npm run check      # mind a fenti, sorban
```

Az e2e tesztek a buildelt kimenetet (`vite preview`) futtatják, így a CSP is érvényben van.
A `@playwright/test` és a `playwright-core` verziója a környezetben előtelepített Chromiumhoz van rögzítve.

## Szerkezet és konvenciók

- Minden ügyféldemó saját mappát kap az `src/` alatt (`index.html`, helyi CSS, TS). A stílusok a demó mappájában maradnak.
- Új útvonal: új mappa, és egy sor a `vite.config.ts` `pages` objektumában.
- Betűk helyben, a `@fontsource` csomagból (csak latin és latin-ext). Távoli betű-, kép- vagy szkriptbetöltés nincs.
- A demók `noindex` jelölést kapnak.

### Neptun Olaj demó fájljai

| Fájl                                   | Szerep                                                   |
| -------------------------------------- | -------------------------------------------------------- |
| `src/neptun-olaj/index.html`           | Oldalszerkezet és felületi szöveg                        |
| `src/neptun-olaj/neptun-olaj.css`      | Helyi stílusok (színek, tipográfia, töréspontok)         |
| `src/neptun-olaj/inquiry.ts`           | Tiszta logika: szolgáltatások, ellenőrzés, előnézet sorai |
| `src/neptun-olaj/main.ts`              | DOM-bekötés: CTA-k, csatornaváltás, hibák, fókusz        |
| `tests/unit/neptun-olaj-inquiry.test.ts` | Egységtesztek                                          |
| `tests/e2e/*.spec.ts`                  | Böngészős tesztek                                        |

## Adatvédelem a megkeresés-előnézetben

- Az adat csak az oldal memóriájában (a mezőkben) él; újratöltéskor elvész.
- Nincs hálózati kérés, URL-módosítás, naplózás, analitika, cookie vagy böngészőtároló.
- A buildelt oldal CSP-je: `connect-src 'none'` és `form-action 'none'`.
- Az űrlap `method="dialog"`, `action` nélkül; a szövegmezőknek nincs `name` attribútuma, és `autocomplete="off"` (űrlapelőzmények és -visszaállítás nélkül), `spellcheck="false"` (nincs felhős helyesírás-ellenőrzés).
- Az előnézet gombja az inicializálásig tiltott, így az előtte érkező kattintás és Enter sem küld semmit.
- Az előnézet az értékeket `textContent`-ként jeleníti meg, és nincs benne küldőgomb.

## Források és tényállítások (Neptun Olaj)

A felületi szöveg és az elérhetőség forrása a jóváhagyott brief. Összevetve: https://neptunolaj.hu/ és https://neptunolaj.hu/etelmaradek-elszallitas/.

- Alátámasztott: Neptun Olaj – MHB Kft.; a +36 1 269 2216 telefonszám (a három közzétett szám egyike) és az info@neptunolaj.hu cím; az öt szolgáltatás; az éttermek, pizzériák és kifőzdék mint célcsoport; a két térség (Budapest és környéke, Balaton környéke) az ételmaradék-elszállítás oldalán.
- Szándékosan kimarad: a lejárt akció, az alapítási év és a működési múlt, a díjmentességi állítás, a termékeredetre és -megfelelőségre vonatkozó állítások, az újrahasznosítási útvonalak, a partnerekre utalás, valamint minden ár, határidő, kapacitás és pontos lefedettség.
