# Versiuni și cache

Jocul nu are pas de build. Ca browserul să nu amestece fișiere din lansări diferite, fiecare adresă din joc primește `?v=<build>`. Numărul vine dintr-un singur loc:

```html
<html lang="ro" data-build="68">
```

## Ce se schimbă

Orice PR care modifică fișiere din `dist/` mărește `data-build` cu 1. Este singurul loc de modificat: nu mai sunt numere separate pentru fiecare modul. `main` se poate publica oricând, iar regula garantează că fiecare publicare are alt număr.

Dacă două PR-uri deschise măresc același număr, al doilea intră în conflict pe acest rând. Rezolvarea este să îl mărești încă o dată.

## Cum ajunge versiunea la fiecare fișier

| Ce | Cum |
| --- | --- |
| Module JavaScript (`import`, `import()`) | Scriptul inline din `index.html` construiește un import map din lista `const modules=[...]`. Codul importă fără versiune (`'./lamps.mjs'`), iar browserul cere `lamps.mjs?v=68`. |
| `game.js` | Pornește prin `<script type=module>import './game.js'</script>`, deci trece prin același import map. |
| Stiluri (`atlas.css`, `pause.css`) | `<link rel="stylesheet" data-href="…">`. Același script inline completează `href` cu versiunea. |
| Date (`city.json`, `relief.bin` …) | `dist/loader.mjs` adaugă versiunea în `loadData`, `required` și `optional`. |
| Imagini și sunete încărcate din cod | Prin `versioned(...)` din `dist/loader.mjs`. |
| Raportul `bug` | Afișează același `data-build`. |

`index.html` nu are versiune: el este punctul de pornire și trebuie să vină proaspăt de la server.

## Când adaugi un fișier

- **Modul nou:** adaugă-l în lista `const modules=[...]` din `index.html`. `npm run check` eșuează dacă un modul importat lipsește din listă.
- **Fișier de date:** încarcă-l prin `required` sau `optional` (vezi [Date-incarcate.md](Date-incarcate.md)).
- **Imagine sau sunet:** folosește `versioned('nume.webp')`.

## Ce verifică `npm run check`

Codul este în `scripts/versions.mjs`, iar testele în `versions.test.mjs`.

- `data-build` există și fiecare modul din listă există.
- Niciun import sau fișier nu are `?v=` sau alți parametri scriși de mână.
- Fiecare modul importat există și este în listă.
- Fiecare fișier de date sau resursă referită din cod există.
- Niciun cod din afara `loader.mjs` nu folosește `fetch` direct.
- Stilurile folosesc `data-href`, iar `index.html` nu pornește module cu `src`.

## Limitări

- Import map-urile adăugate din script cer un browser din 2023 sau mai nou (Chrome 89+, Firefox 108+, Safari 16.4+). Un browser mai vechi încarcă fișierele fără versiune, deci jocul merge, dar fără protecție la cache.
- Paginile separate (`troleibuze.html`, `comparison.html`, `credits.html`) nu folosesc acest mecanism.
- Fișierele din `dist/` neîncărcate de joc (de exemplu `prius-drive.mp3`, `prius/body.webp`) nu sunt verificate.
