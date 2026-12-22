# Cum contribui la Chișinău Taxi

Pornim fiecare schimbare din `main`, ramura stabilă a proiectului. Lucrăm pe o ramură separată și integrăm prin pull request (PR). Versiunea care rulează pe [site-ul jocului](https://chisinau-taxi.openghat8.chatgpt.site) se verifică separat, după publicare.

## 1. Alege ce vrei să rezolvi

Caută în [issues](https://github.com/lu4sh1i/chisinau-taxi/issues) înainte să deschizi unul nou. Lasă un comentariu că preiei problema, descrie rezultatul așteptat și adaugă o listă scurtă de criterii verificabile. Pentru relief, actualizează și [progresul comun din #22](https://github.com/lu4sh1i/chisinau-taxi/issues/22).

| Stadiu | Ce înseamnă |
| --- | --- |
| Planificat | Știm ce trebuie obținut și cum vom verifica rezultatul. |
| În lucru | Cineva a preluat sarcina și a început implementarea. |
| Blocat | În issue sunt descrise obstacolul și următorul pas pentru deblocare. |
| În testare | PR-ul include instrucțiuni de verificare și rezultatele disponibile. |
| Finalizat | Schimbarea a fost verificată în jocul publicat. Pentru documentație este suficientă verificarea pe `main`. |

Stadiul din listele issue-urilor părinte (de exemplu #58) se generează automat din starea issue-urilor și a PR-urilor (`.github/workflows/progress.yml`, `scripts/update-progress.mjs`). Nu edita lista dintre marcajele `<!-- progress:start -->` și `<!-- progress:end -->`: se suprascrie. Regulile:

- **Finalizat** — issue-ul este închis. Îl închidem doar după verificarea în jocul publicat.
- **Blocat** — issue-ul are eticheta `blocat`. Descrie în issue obstacolul și pasul de deblocare.
- **În testare** — există un PR deschis (nu ciornă) care îl menționează prin `Refs #N`, sau PR-ul a fost integrat și toți pașii din „Pași de verificat” sunt bifați.
- **În lucru** — PR ciornă, PR integrat cu pași rămași, sau issue cu responsabil.
- **Planificat** — în rest.

Bifăm pașii pe măsură ce îi verificăm și atașăm dovezile în comentarii: numărul de pași bifați apare în listă, iar fără el un PR integrat rămâne **În lucru**. Pentru un issue părinte nou, adaugă-l în `scripts/progress-parents.json` și pune marcajele în corpul lui. Dacă un PR a fost integrat și încă așteaptă publicarea, păstrăm issue-ul în **În testare** și menționăm acest lucru în comentarii.

## 2. Pornește jocul local

Ai nevoie de acces la repository, Git, Node.js și Python 3. Comenzile de mai jos au fost verificate într-un shell Bash, cu Node.js 24 pentru teste.

```bash
git clone https://github.com/lu4sh1i/chisinau-taxi.git
cd chisinau-taxi
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Deschide [orașul](http://127.0.0.1:8000/), [poligonul](http://127.0.0.1:8000/#poligon) sau [cursa Centru–Ciocana](http://127.0.0.1:8000/#ciocana). Jocul se servește direct din `dist/`. Rulează restul comenzilor într-un al doilea terminal, din rădăcina repository-ului.

## 3. Creează o ramură pentru o singură schimbare

Verifică întâi dacă ai modificări locale de păstrat. Apoi actualizează `main` și creează ramura. Exemplul folosește o corecție pentru #25.

```bash
git status
git switch main
git pull --ff-only origin main
git switch -c fix/25-bridge-collisions
```

Folosim `fix/25-bridge-collisions` pentru corecții, `feat/4-radio` pentru funcții noi și `docs/contributing-workflow` pentru documentație. Un issue mare poate avea mai multe implementări succesive. Păstrăm un singur PR activ pentru fiecare implementare.

Dacă depinzi de alt PR, menționează dependența în issue. După integrarea lui, pornește din noul `main`. Dacă ramura ta există deja, adu schimbările cu `git fetch origin` și `git merge origin/main`, rezolvă conflictele și repetă testele.

## 4. Verifică schimbarea

```bash
npm test
npm run check
```

`npm test` rulează `node --test *.test.mjs`. `npm run check` verifică sintaxa modulelor din `dist/` și spațiile goale la final de rând. Proiectul nu are dependențe de rulare, deci nu este nevoie de `npm install`. `package.json` setează `"type": "module"`: fără el, Node tratează fișierele `.js` din `dist/` ca CommonJS și testele Jolt eșuează la import.

**Testul de pornire** încarcă jocul în Chromium (poligon și oraș) și eșuează la orice eroare de pagină sau la un fișier lipsă. Cere Playwright, instalat separat:

```bash
npm install --no-save playwright
npx playwright install chromium
npm run test:boot
```

La fiecare PR către `main`, GitHub Actions rulează aceleași verificări (`.github/workflows/ci.yml`). Un PR cu verificări roșii nu se integrează. Dacă un test eșuează, rulează aceeași comandă local, repară cauza și nu dezactiva testul.

- Pentru un bug, reproduce problema înainte de modificare. Adaugă, când este posibil, un test automat care eșuează înainte de corecție și trece după.
- Pentru condus sau fizică, testează în poligon și pe strada afectată. Verifică pornirea din repaus, frânarea, coliziunile și resetarea.
- Pentru poduri, verifică ambele sensuri, fiecare bandă, intrările laterale și drumul de dedesubt. Încarcă și drumurile vecine în test. Compară asfaltul, sprijinul roților și contactul șasiului.
- Pentru interfață sau grafică, folosește aceeași cameră înainte și după. Verifică desktopul și mobilul. Distinge telefonul fizic de simulare și precizează ce a rămas netestat.
- Pentru setările salvate în browser, consultă [docs/Setari-salvate.md](docs/Setari-salvate.md). Nu citi `localStorage` direct din `game.js`.
- Pentru versiuni și cache, consultă [docs/Versiuni.md](docs/Versiuni.md). Nu scrie `?v=` de mână în importuri sau în adrese de fișiere; `npm run check` respinge asta.
- Pentru fișierele de date încărcate la pornire, consultă [docs/Date-incarcate.md](docs/Date-incarcate.md). Nu folosi `fetch` direct pentru date: treci prin `dist/loader.mjs`.
- Pentru comenzile de la dispecerat: alegerea cursei este în `dist/orders.mjs` (fără DOM, cu teste în `orders.test.mjs`), iar fereastra ofertei în `dist/offer-panel.mjs`. Nu adăuga accesări DOM în logica comenzilor.
- HUD-ul de condus (strada, virarea, distanța, viteza, banii, media, indicația compactă) este în `dist/hud.mjs`. Din `game.js` folosește `hud.*`, nu `$()` pe aceste elemente.
- Notificările (mesajul scurt `toast`, mesajele fixe și evaluarea de la final de cursă) sunt în `dist/notices.mjs`. Din `game.js` folosește `toast()` sau `notices.*`.
- Panourile poligonului, turului și starea meniului (sunet, motor de fizică, repoziționare) sunt în `dist/panels.mjs`.
- Reperele construite o singură dată (Catedrala, monumentul lui Ștefan cel Mare, Sala cu Orgă, Teatrul, Opera, Președinția, Parlamentul, Muzeul de Artă, Sfânta Teodora, Aleea Clasicilor) sunt în `dist/landmarks.mjs`, iar fațadele din centru în `dist/facades.mjs`. Primesc explicit, prin obiectul `kit`, tot ce folosesc din `game.js`. Păstrează ordinea apelurilor `rand()`/`pick()`; `landmarks.test.mjs` verifică amprenta construcției.
- Sectoarele de 200 × 200 m din afara centrului (teren, apă, clădiri, străzi, stâlpi, copaci) se construiesc în `dist/city-build.mjs` (`buildEast`). `game.js` îi dă dependențele o singură dată, la primul sector; `batches` și `seed` trec prin getter/setter, pentru că sectorul le schimbă. `city-build.test.mjs` verifică amprenta pe sectoare reale din `blocks*.json`.
- Pentru modificări de hartă, consultă [MAP.md](MAP.md), [planul de relief](docs/Plan-relief-Chisinau-Taxi.md) și [auditul v63](docs/relief/v63/README.md). Verifică GPS-ul, cursele și troleibuzele după schimbarea rețelei rutiere.

### Cum raportezi un bug din joc

Apasă tasta backslash (\) și introdu `xray` pentru coliziuni. Apoi apasă butonul **Raportează o eroare** din consolă sau scrie `bug`. Scrie `help` pentru lista codurilor. Atașează captura și textul în issue. Include versiunea, strada, coordonatele X/Z, orientarea, viteza, modul de condus, dispozitivul și pașii de reproducere. Explică ce te așteptai să se întâmple și ce s-a întâmplat efectiv.

## 5. Deschide și integrează PR-ul

Selectează doar fișierele relevante. Verifică separat fișierele noi, deoarece `git add -p` nu le include implicit.

```bash
git add -p
git diff --cached --check
git diff --cached --stat
git commit -m "Corectează coliziunile pe bretelele de la Albișoara (#25)"
git push -u origin HEAD
```

Deschide PR-ul către `main`. Poți copia acest șablon și înlocui exemplul cu numărul issue-ului tău.

```markdown
## Scop
Refs #25

## Ce s-a schimbat
- Rezumatul modificărilor

## Cum se verifică
- Traseu, coordonate și pași
- Rezultate înainte și după
- Teste automate și dispozitive folosite

## Limitări și revenire
- Ce a rămas neverificat
- Ultima versiune stabilă
```

Folosește `Refs #25` pentru a păstra issue-ul deschis până la verificarea în producție. Evită închiderea automată prin `Closes` dacă publicarea sau alte criterii sunt încă în așteptare.

Înainte de merge, verifică diferențele față de `main`, rezultatele testelor și observațiile de la review. Cere o a doua verificare pentru modificări cu impact mare asupra fizicii, hărții sau salvărilor. Folosește **Create a merge commit** pentru a păstra istoricul. Verifică rezultatul pe `main` și repetă testele după integrare.

## 6. Publicarea automată

Același flux se aplică pentru Codex, Claude Code și colaboratorii umani. Folosește un PR către `main` și fă merge din GitHub, prin contul tău sau prin aplicația GitHub conectată. Pentru schimbări în `dist/`, mărește `data-build` înainte de merge. Rezolvă eventualele conflicte de versiune cu alte PR-uri.

1. GitHub Actions rulează testele, verificarea sintaxei și pornirea în Chromium pe PR. Jobul **Pachet Sites** verifică separat buildul Worker.
2. După merge, GitHub repetă verificările pentru commitul rezultat pe `main`. Dacă reușesc, în [Actions](https://github.com/lu4sh1i/chisinau-taxi/actions/workflows/ci.yml) apare arhiva privată `sites-<SHA>`, păstrată 7 zile. Rezumatul indică amprenta SHA-256 a surselor.
3. Automatizarea ChatGPT **Publică Chișinău Taxi** a proprietarului primește evenimentul de merge și așteaptă verificările de pe `main` până la 15 minute. Verifică proiectul, amprenta și actualitatea commitului. Ignoră o versiune depășită sau identică cu cea live, inclusiv PR-urile de documentație.
4. Când conținutul diferă, automatizarea folosește Sites pentru build și publicare pe [adresa jocului](https://chisinau-taxi.openghat8.chatgpt.site). Rezultatul publicării este în istoricul automatizării și în Sites. Un job verde în Actions confirmă pregătirea pachetului. Verifică versiunea live prin comanda `bug`, condusul și scenariul modificat înainte de închiderea issue-ului.

### Limite și recuperare

- Declanșatorul este integrarea PR-ului. Un push direct, un PR închis fără merge sau repetarea unui job în Actions nu declanșează publicarea. Evită merge prin `GITHUB_TOKEN` al unui workflow, deoarece poate suprima verificările push.
- Automatizarea depinde de conexiunile proprietarului la GitHub și Sites. GitHub nu primește date de autentificare Sites. Secretul `GITHUB_REPORT_TOKEN` rămâne exclusiv pentru raportări.
- La eșec verifică rularea pentru SHA-ul vizat. Corectează prin PR sau, după verificări reușite, cere republicarea explicită a ultimului SHA din `main`. La o regresie blocantă republică ultima versiune stabilă din Sites și aliniază `main` printr-un PR de revenire.
- Pentru un release manual folosește un checkout curat. Rulează testele înainte de `node scripts/build-reports.mjs`, deoarece buildul adaugă directoare generate în `dist/`. Păstrează configurația Sites, Worker-ul, D1, secretele și audiența. Vezi [raportarea](docs/Raportare-GitHub.md).
