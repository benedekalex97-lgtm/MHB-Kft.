# Mérés – mi van már az oldalon, és hogyan kösd be

Az oldal ma **semmit nem mér, és nem tölt be külső szkriptet**. Annyi van előkészítve, hogy a
fontos pillanatokban névtelen eseményt tesz a böngésző `window.dataLayer` tömbjébe. Ez a
Google Tag Manager (GTM) szabványos formája. Amíg nincs címkekezelő, ezek az események
sehová nem jutnak el.

## Események

Minden esemény tartalmazza a `page_path` mezőt (pl. `/etelmaradek-elszallitas/`). Személyes adat
(név, telefonszám, e-mail-cím, település, megjegyzés) egyikbe sem kerül, ezt teszt ellenőrzi.

| Esemény (`event`) | Mikor | További mezők |
|---|---|---|
| `lead_submit` | A megkeresést a szerver elfogadta (sikeres küldés) | `lead_services`: a bejelölt szolgáltatások vesszővel, pl. `etolaj,zsirfogo`; `lead_channel`: `phone` vagy `email` |
| `call_click` | Kattintás egy telefonszámra | `link_location`: hol volt a link (`header`, `hero`, `contact`, `footer`, `etolaj`, `hasznalt-olaj`, `etelmaradek`, `zsirfogo`, …) |
| `email_click` | Kattintás az e-mail-címre | `link_location`: `contact`, `footer` vagy `egyeb` |
| `cta_click` | Kattintás az „Egyeztetést kérek” gombra | `cta`: `etolaj`, `hasznalt-olaj`, `etelmaradek`, `zsirfogo` vagy `altalanos` |

A szolgáltatások kulcsai: `etolaj` (1. üzletág), `hasznalt-olaj` (2.), `etelmaradek` (3.),
`zsirfogo` (kiegészítő).

## Bekötés lépésről lépésre

### 1. Fiókok

- A GTM-tároló, a GA4-tulajdon, a Google Ads, a Meta Business és a Search Console a **cég nevére**
  és céges e-mail-címre kerüljön.
- A tulajdonos a cég legyen, te adminisztrátor.

### 2. Hozzájárulás (sütibanner)

- A GA4, a Google Ads és a Meta Pixel sütit használ, ehhez előzetes hozzájárulás kell.
- Javaslat: a Google által minősített hozzájárulás-kezelő (CMP), amelynek van GTM-sablonja.
- A Google 2024 márciusa óta az EGT-ben a Consent Mode v2 jelzéseit várja (`ad_storage`,
  `analytics_storage`, `ad_user_data`, `ad_personalization`). Alapértelmezés: mind `denied`, amíg a
  látogató nem dönt.

### 3. Az oldal kódja (fejlesztési feladat, kb. fél nap)

- **GTM betöltése külön fájlból.** A mostani CSP (`script-src 'self'`) a szokásos beágyazott
  GTM-kódrészletet letiltja. Egy kis saját szkript tölti be a `gtm.js`-t, és előtte beállítja a
  hozzájárulás alapértelmezését.
- **A CSP bővítése** a GTM, a GA4, a Google Ads, a Meta és a CMP domainjeivel. Két helyen kell, és
  a kettőnek egyeznie kell, ezt teszt ellenőrzi:
  - a `vite.config.ts` (`contentSecurityPolicy`);
  - a `vercel.json` (`Content-Security-Policy` fejléc).
- **Kiindulási domainlista** (a Google és a Meta CSP-útmutatója szerint ellenőrizendő):
  - `script-src`: `https://www.googletagmanager.com`, `https://connect.facebook.net`, és a CMP domainje;
  - `connect-src`: `https://*.google-analytics.com`, `https://*.analytics.google.com`,
    `https://www.googletagmanager.com`, `https://*.g.doubleclick.net`, `https://www.google.com`,
    `https://www.facebook.com`;
  - `img-src`: `https://www.googletagmanager.com`, `https://*.google-analytics.com`,
    `https://*.g.doubleclick.net`, `https://www.google.com`, `https://www.google.hu`,
    `https://www.facebook.com`;
  - `frame-src`: `https://td.doubleclick.net`, `https://www.googletagmanager.com`.
- A GTM-ben **egyéni HTML-címkét ne használj**, mert ahhoz `'unsafe-inline'` kellene. Mindenre
  van beépített címke vagy sablon (GA4, Google Ads, Meta Pixel).

### 4. Jogi szövegek

- Az adatkezelési tájékoztató most azt írja, hogy az oldal nem használ sütit és nem mér.
- A bekötéssel együtt frissíteni kell, és süti-tájékoztató is kell (milyen süti, mire, meddig,
  kinek). A szöveg a cég, illetve a jogász jóváhagyásával kerüljön ki.

### 5. GTM-beállítás

- **Triggerek:** egyéni esemény (Custom Event) a `lead_submit`, `call_click`, `email_click` és
  `cta_click` eseményre.
- **Változók:** adatréteg-változó (Data Layer Variable) a `lead_services`, `lead_channel`,
  `link_location`, `cta` és `page_path` mezőre.
- **GA4:** eseménycímke mind a négy eseményre. A `lead_submit` legyen kulcsesemény (konverzió).
- **Google Ads:** konverziós címke a `lead_submit`-re. Ha pillérenként külön kampány fut,
  pillérenként külön konverziós művelet, a trigger feltétele: `lead_services` tartalmazza
  (contains) például az `etelmaradek` értéket.
- **Meta:** Pixel `Lead` esemény a `lead_submit`-re, és `Contact` a `call_click`-re.

### 6. Ellenőrzés

- GTM előnézet (Preview) és GA4 DebugView.
- Az oldal bármelyik böngészőben ellenőrizhető: a konzolban a `dataLayer` beírása után látszanak
  az események.

## Szándékosan későbbre hagyva

- **A forrás a leadben** (UTM-paraméterek, landolóoldal): a lead CRM-be töltésével együtt érdemes
  megtervezni. A leadhez kötve személyes adattá válik, ezért a tájékoztatóba is bele kell írni.
- **Hirdetési kattintásazonosító** (`gclid`, `fbclid`) a leadben: kell az offline konverzióhoz
  (a CRM-ben lezárt üzlet visszaküldése a Google Adsbe). Hozzájárulás és tájékoztató kell hozzá.
- **Hívásmérés** (melyik kampány hozott telefonhívást).
