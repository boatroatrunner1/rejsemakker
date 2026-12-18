# Rejsemakker – start her

Dette er en rigtig app (en såkaldt PWA), som kan ligge på en gratis hjemmeside og installeres på Pixel-telefonen. Den har rigtigt kort, GPS, offline-brug, 150+ steder med filtre for par, børnefamilier (alder), venner og seniorer, dagsruter, billetter offline, vejr, kurs og drikkepenge-regner.

## Det du skal gøre (Windows)

**Trin 1 – Pak mappen ud**
1. Find filen `rejsemakker.zip`, du har hentet.
2. Højreklik på den og vælg **Udtræk alle…** og derefter **Udtræk**.
3. Flyt mappen `rejsemakker` til dit Skrivebord.

**Trin 2 – Åbn Claude Code i mappen**
1. Åbn mappen `rejsemakker`.
2. Højreklik på et tomt sted i mappen og vælg **Åbn i Terminal**.
3. Skriv `claude` og tryk **Enter**.

**Trin 3 – Giv Claude Code opgaven**
Kopiér teksten herunder, sæt den ind i Claude Code og tryk **Enter**:

> Læs START-HER.md og CLAUDE.md. Gør derefter opgaverne under "Opgaver til Claude Code" for mig. Forklar mig på almindeligt dansk, hvad du gør, uden fagudtryk. Stop og spørg mig, hvis jeg skal logge ind eller trykke et sted.

Claude Code henter nu kortet, tjekker stederne, tester appen og lægger den på GitHub. Det tager nogle minutter.

**Trin 4 – Åbn appen på telefonen**
1. Når Claude Code er færdig, giver den dig en adresse som `https://DITBRUGERNAVN.github.io/rejsemakker/`.
2. Åbn adressen i **Chrome** på Pixel-telefonen.
3. Tryk på de tre prikker øverst til højre og vælg **Føj til startskærm** (eller **Installér app**).
4. Åbn appen, gå til fanen **Tur** og tryk **Hent offline-kort**. Gør det på wifi.
5. Tryk 🎯 på kortet første gang og tillad placering.

---

## Opgaver til Claude Code

1. `node tools/get-map.mjs` – henter offline-kortet (`tiles/nyc.pmtiles`) og skrifttyper (`assets/`). Filen skal være under 95 MB (scriptet prøver selv lavere detaljegrad).
2. `node tools/geocode-places.mjs` – tjekker og retter stedernes koordinater. Se `tools/geocode-report.json` bagefter, og ret de steder, der afviger mere end 400 m (ret dem direkte i `data/nyc/places.json`).
   ⚠️ Ret koordinater direkte i `data/nyc/places.json`. Kør IKKE `tools/seed/build-data.py` bagefter, for det overskriver filen.
3. `node tools/osm-places.mjs` – henter flere hundrede ekstra steder fra OpenStreetMap og Wikidata til `data/nyc/places.osm.json`.
4. Start appen lokalt: `npx serve -l 8080 .` og åbn http://localhost:8080. Tjek at kortet vises, at stederne kommer frem, og at "Lav ruter automatisk" virker. Ret fejl, hvis der er nogen.
5. Læg appen på GitHub Pages:
   - `git init`, `git add .`, `git commit -m "Rejsemakker"`.
   - Opret et offentligt repo `rejsemakker` (fx `gh repo create rejsemakker --public --source=. --push`). Hvis `gh` ikke er logget ind, så guid brugeren til at logge ind.
   - Slå Pages til: Settings → Pages → Deploy from a branch → `main` / `(root)`.
   - Fortæl brugeren adressen. Appen indeholder ingen personlige data, alt gemmes på telefonen.
6. Hver gang filer ændres: hæv `VERSION` i `sw.js` (fx `rm-v2`), så telefonerne henter den nye version.

Se `CLAUDE.md` for hvordan appen er bygget og hvad der mangler.
