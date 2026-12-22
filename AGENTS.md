# Chișinău Taxi: instrucțiuni pentru agenți

Aceste reguli se aplică întregului repository. Citește [CONTRIBUTING.md](CONTRIBUTING.md) pentru fluxul complet și comenzile actuale înainte să modifici fișiere.

## Colaborare

- Verifică issue-ul și PR-urile active înainte de lucru. Notează ce preiei și ce trebuie verificat. Dacă altcineva lucrează în aceleași fișiere, separă scopurile sau așteaptă integrarea schimbării de care depinzi.
- Verifică `git status` și păstrează modificările locale. Pornește de la `main` actualizat, folosește o ramură separată și păstrează un singur PR activ per implementare. Nu scrie direct pe `main`.
- În PR, folosește `Refs #N`. Include pașii de testare, rezultatele și limitările. Nu integra un PR cu verificări eșuate și nu închide issue-ul înainte de verificarea cerută în [CONTRIBUTING.md](CONTRIBUTING.md).

## Arhitectură

- Clientul se servește local din `dist/`. Producția folosește un Worker și D1. Pornește-l de la rădăcină cu `npm run serve`. Păstrează fizica Jolt separată de codul de interfață și randare; pentru investigarea unui bug distinge geometria vizuală de coliziuni.
- Pentru hartă, relief și trasee, consultă [MAP.md](MAP.md). Pentru date și salvări, urmează [convențiile de încărcare](docs/Date-incarcate.md) și [regulile pentru setări salvate](docs/Setari-salvate.md).
- Pentru modificări în `dist/`, urmează [docs/Versiuni.md](docs/Versiuni.md): mărește `data-build` în `dist/index.html`, fără să adaugi manual `?v=` la importuri sau resurse.

## Verificare și publicare

- Rulează `npm test` și `npm run check`. Pentru modificări care afectează jocul, rulează și `npm run test:boot` cu Playwright/Chromium, conform ghidului. Spune ce nu ai rulat și de ce.
- Pentru fizică, testează în poligon și pe strada afectată. Notează versiunea din `bug`, adresa dacă testul e online, traseul, modul de condus și ce ai observat. Pentru grafică și interfață, verifică și mobilul: separă rezultatele de pe telefon fizic de cele din emulare. Semnalează orice scădere vizibilă de performanță.
- [Publicarea automată](CONTRIBUTING.md#6-publicarea-automată) pornește după merge în `main`, indiferent de autor. Nu lansa un al doilea deploy în paralel. Nu declara versiunea live fără confirmarea Sites. Pentru recuperare urmează ghidul și păstrează Worker-ul, DB și secretele.
