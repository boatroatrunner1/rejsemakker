# Rejsemakker – projektbeskrivelse til Claude Code

**Bruger:** skriver dansk, vil have almindeligt dansk uden fagudtryk og meget tydelige trin-for-trin-instruktioner (præcis hvad der skal klikkes). Bruger Windows. Appen skal bruges på en Pixel 10 Pro (Chrome) og på pc, og på sigt sælges (App Store / Google Play) og oversættes til 30+ sprog.

## Hvad appen er
Statisk PWA uden byggetrin (ren HTML/CSS/JS, ingen server). Hostes på GitHub Pages. Alt brugerdata ligger lokalt (localStorage + IndexedDB).

## Filer
- `index.html`, `css/`, `js/app.js` – hele appen (én fil, ingen moduler).
- `vendor/` – MapLibre GL JS og pmtiles (lokale kopier, så de virker offline).
- `style/light.json`, `style/dark.json` – Protomaps-kortstil (genereret fra `@protomaps/basemaps`). `{{BASE}}` og `{{TILES}}` udskiftes i `buildStyle()`.
- `tiles/<by>.pmtiles` – offline-kort (genereres af `tools/get-map.mjs`). Hentes af brugeren til IndexedDB (tandhjulet → Avanceret) og læses via `pmtiles.FileSource`.
- `assets/fonts`, `assets/sprites` – kortets skrifttyper og ikoner (hentes af `tools/get-map.mjs`).
- `data/cities.json` – byer (center, bbox, hoteller, tips). `data/<by>/places.json` (fakta) + `text.<sprog>.json` (navne/beskrivelser/tip) + `places.osm.json` (ekstra steder fra OSM) + `fallback.geo.json` (simpelt kort, hvis `.pmtiles` mangler).
- `sw.js` – offline-motor. Hæv `VERSION` ved ændringer.
- `tools/` – dataværktøjer. `tools/seed/` indeholder kilden til de håndskrevne steder (`build-data.py`).

## Designvalg
- Fakta og tekst er adskilt, så flere sprog kan tilføjes: ny fil `data/nyc/text.<sprog>.json` + `i18n/<sprog>.json`. UI-tekster bruger `t('dansk tekst')`, og `i18n/<sprog>.json` mapper dansk tekst → oversættelse. `da.json` er tom.
- Flere byer: tilføj i `data/cities.json` + `data/<by>/…`. `S.city` styrer valget (ingen by-vælger i UI endnu).
- Filtre: `a` = hvem stedet passer til (c=par, f=børnefamilie, v=venner/solo, s=seniorer), `k` = [mindstealder, maksalder] for børn.
- Priser er vejledende USD pr. person (`usd`), `null` = ukendt (OSM-steder).
- Deling mellem to telefoner sker via en delekode (base64). Ægte realtidssynk er ikke bygget.

## Mangler / næste skridt
1. Alle UI-tekster skal igennem `t()` (de fleste er det), og sprogvælger skal bygges, når der er oversættelser.
2. Åbningstider live (Google Places eller OSM `opening_hours`). Google kræver nøgle og betalingskort og har vilkår for caching/visning, så tjek dem før kommerciel brug.
3. Realtidssynk mellem to brugere (fx Supabase eller Firebase).
4. Pakning til App Store / Google Play (Capacitor). Kræver udviklerkonti.
5. Flere kuraterede steder, billeder, ugentlig auto-opdatering af data.
6. Test på Pixel (GPS, offline, installation) og ret fejl.

## Offline-kort og opdatering (lært på Pixel, dec. 2026)
- **Hæv altid `VERSION` i `sw.js`** ved ændringer. `install` henter filerne med `cache:'reload'`, ellers kan GitHub Pages' 10 minutters cache give gammel kode i den nye mappe. Dette er den mest sandsynlige årsag til, at et tomt kort på telefonen "forsvandt" i `rm-v5` (ikke bekræftet).
- Det hentede kort gemmes i IndexedDB (`rm-db`, store `blobs`) som 2 MB-stykker `tiles2-<by>-<n>` + `tiles2-<by>-meta` (skrives sidst, så en halv hentning aldrig ser færdig ud). `ChunkSource` i `js/app.js` giver pmtiles de rigtige byte-områder. `checkTiles()` læser kortets hoved og en flise midt i byen, før kopien bruges.
- Kopien erklæres først klar efter kontrol af størrelse (Range-svar, ikke den pakkede `content-length`) og prøveopslag. Fejler noget, bruges kortet fra nettet, og `rm-dlerr` (localStorage) viser årsagen under tandhjulet. `dropLocal()` er nødbremsen (tomt kort, kortet bliver ikke klar, 3 flisefejl) og husker valget i `rm-nolocal`.
- `idb()` genbruger én forbindelse. Åbn ikke en ny pr. læsning.
- Tom-kort-kontrollen (`checkBlank`) venter, mens siden er skjult, så en god kopi ikke kasseres, bare fordi skærmen var slukket.
- **Fejlfinding på telefonen:** tandhjulet → "Kortdiagnose" viser appversion (`APPV` i `app.js`, skal matche `VERSION` i `sw.js`), kortets tilstand (local/remote), antal tegnede kortlag, læsninger/fejl i den lokale kopi og grafikkort. Tjek versionen først.
- Kortets udseende kan sættes til Automatisk/Lys/Mørk under tandhjulet. Hvis det mørke kort ikke tegner noget, skifter appen én gang til lyst.
- Hold `APPV` i `js/app.js` og `VERSION` i `sw.js` ens, når du hæver versionen.
- Windows: kør `tools/get-map.mjs` fra PowerShell, ikke Git Bash (Git Bashs `tar` fejler på `C:`-stier).

## Færdige dagsruter (tilføjet dec. 2026)
- Data i `data/<by>/routes.json`: stop med `id` (fra places.json), valgfrit `min`, `at` ("HH:MM"), `meal`, `opt` (2 = kun tempo middel/højt, 3 = kun højt), `flex` (aftensted uden fast starttid). Logik i `js/routes.js`; tidsplanen (`timeline` i `app.js`) deles med fanen Plan.
- Kortikonerne skal have `position:absolute` i `css/map.css`, fordi `markerEl` overskriver `className` (ellers står ikonerne forskudt).
- Til test lokalt: service workeren gemmer css/js under samme `VERSION`, så ryd cache, hvis en rettelse ikke slår igennem.
