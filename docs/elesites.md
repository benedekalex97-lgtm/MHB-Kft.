# Élesítés – neptunolaj.hu

## Állapot

- Vercel-projekt: `mhb-kft` (csapat: benedekalex97-lgtm), a GitHub-repóhoz kötve.
- Minden push előnézeti telepítést indít; a production a Vercelben beállított éles ágból épül.
- Az előnézeti címek Vercel-bejelentkezéshez kötöttek. Saját domainen ez a védelem nem érvényes.
- Környezeti változó még nincs beállítva, ezért az űrlap küldése most `503`-at ad: a látogató
  hibaüzenetet és a telefonszámot látja. A Resend a feladó domainjét DNS-rekordokkal ellenőrzi,
  ezért az e-mail-küldés a neptunolaj.hu bekötésével együtt indul.
- Szerkezet: főoldal és négy szolgáltatásoldal a három üzletágra (étolaj, használt sütőolaj,
  ételmaradék) és a zsírfogótisztításra, mindegyiken űrlappal. Részletek: `docs/audit-2026-12.md`.
- Mérés: csak előkészítve (névtelen `dataLayer`-események), címke és süti nincs. Bekötés: `docs/meres.md`.

## A megbeszélés előtt (kb. 30 perc)

1. **Resend:** fiók → *Domains* → `neptunolaj.hu` hozzáadása. A kapott SPF/DKIM rekordokat
   a domain DNS-ébe kell felvenni. Ha erre a megbeszélés előtt nincs hozzáférés, ideiglenesen
   egy már ellenőrzött saját domainről is küldhető (pl. `weboldal@<saját-domain>`), és élesítés
   után át kell állni a `neptunolaj.hu`-ra.
2. **Vercel → mhb-kft → Settings → Environment Variables** (Production és Preview):
   `RESEND_API_KEY`, `MAIL_FROM`, és ha más címre kell küldeni, `MAIL_TO`.
3. **Éles ág:** a `claude/neptun-olaj-demo-yz9iam` ág összefésülése a `main`-be (PR), és
   a Vercelben a *Settings → Git → Production Branch* értéke legyen `main`. A GitHubon az
   alapértelmezett ág beállítása: *Settings → General → Default branch*.
4. **Próbaküldés** a production címen (`mhb-kft.vercel.app`): egy telefonos és egy e-mailes
   megkeresés. Az e-mailnek meg kell érkeznie az `info@neptunolaj.hu` címre, az e-mailes
   válaszmódnál a *Válasz* gomb a megadott címre válaszol.
5. **DNS előkészítése:** a domain jelenlegi DNS-rekordjairól képernyőkép (visszaálláshoz),
   és ha lehet, az `A`/`CNAME` rekordok TTL-jét le kell venni 300 másodpercre.

## A megbeszélésen: élesítés (kb. 10 perc)

1. **Vercel → mhb-kft → Settings → Domains:** `neptunolaj.hu` és `www.neptunolaj.hu` hozzáadása.
   A `www` irányítson át a `neptunolaj.hu`-ra (vagy fordítva, de a canonical címek a
   `https://neptunolaj.hu/` alakot használják).
2. A Vercel kiírja a szükséges rekordokat. **Pontosan azokat** kell beírni a domain
   DNS-kezelőjében: a gyökérdomainhez `A` rekordot, a `www`-hez `CNAME`-et.
3. **Az MX és a TXT rekordokhoz nem nyúlunk.** Ezeken megy az `info@neptunolaj.hu` levelezés.
4. A Vercel pár percen belül ellenőrzi a domaint és kiállítja a tanúsítványt (HTTPS).
5. Ellenőrzés: `https://neptunolaj.hu`, `https://www.neptunolaj.hu`, egy régi cím
   (pl. `/zsirfogo-tisztitas/` → a főoldal zsírfogó részére), és egy éles próbaküldés.

**Visszaállás:** a régi `A`/`CNAME` értékek visszaírása a képernyőkép alapján. A levelezést ez sem érinti.

## Élesítés előtti ellenőrzés

```bash
npm run build && npm run golive-check
```

Hibát ad, amíg az adatkezelési tájékoztatóban és az impresszumban kitöltendő adat maradt,
vagy ha nem jóváhagyott állítás (akció, évszám, díjmentesség, más telefonszám stb.) kerül az oldalra.
A sárga, szaggatott keretes mezők a bemutatón szándékosan látszanak.

## Ügyfél-jóváhagyás

### Kitöltendő adatok (adatkezelés, impresszum)

- [ ] A cég teljes neve, székhelye, cégjegyzékszáma, nyilvántartó bírósága, adószáma
- [ ] Az adatok megőrzési ideje (javaslat: a megkeresés lezárását követő 1 év)
- [ ] Az `info@neptunolaj.hu` postafiók szolgáltatója
- [ ] A Resend jogi adatai, a Vercel címe, a tárhelyszolgáltató elérhetősége, az adattovábbítás jogalapja
- [ ] A tájékoztató hatálybalépésének dátuma

### A jelenlegi oldalról átvett, finomított állítások

- [ ] Saját márkás napraforgó-étolaj
- [ ] Pálmaolaj: jól bírja a magas hőfokot, tartós sütéshez kiadós
- [ ] Használt sütőolaj: minőségtől függően újrahasznosítás vagy ártalmatlanítás, többnyire bioüzemanyag lesz belőle
- [ ] Ételmaradék: biogázüzemben hasznosul, nem hulladéklerakóba vagy csatornába kerül
- [ ] Ételmaradék: az elszállítást és az utókezelést a jogszabályi keretek között átvállalják
- [ ] Zsírfogótisztítás alkalmanként vagy beütemezett rendszerességgel
- [ ] Célcsoportok: éttermek, pizzériák, kifőzdék, pékségek, cukrászdák, üzemi konyhák
- [ ] Ételmaradék-térségek: Budapest és környéke, Balaton térsége
- [ ] Folyamat: megkeresés → egyeztetés (mennyiség, gyakoriság, díj) → megállapodás

### Szándékosan kimaradt (csak megerősítés után kerülhet vissza)

- [ ] A régi oldalon szereplő további telefonszámok: +36 1 312 1790, +36 70 953 2817 (most csak a +36 1 269 2216 szerepel)
- [ ] Alapítási év, tapasztalat évszáma, „100% magyar termék” (a régi oldal ellentmond magának: a Rólunk 1995-öt, a napraforgó-oldal 1998-at ír)
- [ ] Használt sütőolaj: milyen jogcímen gyűjti a cég (MOHU-alvállalkozó, saját engedély, állati melléktermék), és ki fizet kinek. Részletek: `docs/audit-2026-12.md`
- [ ] Étolaj szállítási területe (a régi oldal szerint „az ország teljes területén”)
- [ ] Akciók és árak (a 2025. április 30-ig szóló ételmaradék-akció lejárt)
- [ ] Engedélyek, tanúsítványok, partnerek, referenciák, kapacitás, válaszidő

## Képek

A jelenlegi oldalon saját SVG-ikonok szerepelnek. Valódi fotó a hitelesebb: a legjobb a saját
autó, a saját márkás kanna és egy begyűjtés fotója. Átmenetre Shutterstock-javaslatok
(licencelni kell, a keresőből nem tölthetők le):

| Hova                         | Kép                                                                 |
| ---------------------------- | ------------------------------------------------------------------- |
| Nyitóblokk / friss olaj      | [Felülnézeti fritőz, aranyszínű olaj](https://www.shutterstock.com/image-photo/top-down-view-food-deep-frying-bubbling-2750304675) (2750304675) |
| Nyitóblokk, alternatíva      | [Kosár forró olajban, ipari konyha](https://www.shutterstock.com/image-photo/golden-food-cooking-hot-boiling-oil-4244348851) (4244348851) |
| Használt sütőolaj            | [Gyűjtőkannák egy étterem konyhája előtt](https://www.shutterstock.com/image-photo/used-cooking-oil-recycling-group-plastic-2513508061) (2513508061) |
| Használt sütőolaj, alt.      | [Használt olaj kannákban](https://www.shutterstock.com/image-photo/stock-used-cooking-oil-jerry-cans-2219771043) (2219771043) |
| Ételmaradék                  | [Ételmaradék gyűjtőedényben, vendéglátás](https://www.shutterstock.com/image-photo/food-scraps-full-trash-bin-produced-2436064943) (2436064943) |
| Zsírfogó                     | [Padlóra szerelt zsírfogó](https://www.shutterstock.com/image-photo/floor-mounted-three-compartment-grease-interceptors-1661801677) (1661801677) |
| Napraforgóolaj               | Saját márkás termékfotó javasolt; stock csak semleges: [nagy kiszerelésű olajos flakonok](https://www.shutterstock.com/image-photo/vibrant-display-numerous-large-plastic-bottles-2670199351) (2670199351) |

Kerülendő: más márka címkéje a képen, gyűjtőautó vagy tartálykocsi (kapacitást sugallhat),
illetve undorító, koszos zsírfogós képek.
