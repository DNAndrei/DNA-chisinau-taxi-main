# Raportarea din joc

Deschide consola cu tasta `\` sau din meniul de pauză. Scrie `bug`, descrie problema în minimum cinci caractere și alege dacă incluzi captura. Butonul „Trimite pe GitHub” trimite datele afișate. Copierea și salvarea rămân locale. Jucătorii nu au nevoie de cont GitHub. Nu include date personale.

## Configurare pentru responsabilul de release

1. Creează un [token GitHub cu permisiuni limitate](https://github.com/settings/personal-access-tokens/new), cu expirare și acces doar la `lu4sh1i/chisinau-taxi`. Selectează **Issues → Read and write**. Nu acorda acces de scriere la cod. Verifică existența etichetelor `bug` și `in-game-report`.
2. Adaugă `GITHUB_REPORT_TOKEN` ca secret de producție în Sites. Nu pune valoarea în chat, fișiere, GitHub Issues sau în client. La rotire, publică din nou și revocă vechiul token. Fără secret, cererea primește 503.
3. Dintr-un checkout curat rulează `npm test`, `npm run check` și `npm run test:boot` cu Playwright. Serverul static local servește doar interfața. Simularea API din teste nu folosește token.
4. Pentru Sites rulează `node scripts/build-reports.mjs` în etapa de build înainte de împachetare. Se păstrează sursele din `dist/`, iar ieșirea Worker folosește `dist/client/`, `dist/server/index.js` și `dist/.openai/hosting.json`. Nu publica doar fișierele statice. Worker-ul are nevoie de resurse statice și de legătura D1 `DB`. Tabela `reports` se inițializează la prima cerere.
5. După publicare verifică jocul în oraș și poligon, apoi trimite un raport de test autorizat cu captură. Compară numărul cu GitHub, verifică etichetele, imaginea și linkul spre stradă. Repetă testul din același loc. Închide raportul de test. Dacă jocul nu pornește, revino la versiunea Sites stabilă anterioară.

## Date și limite

- Descrierea și diagnosticul sunt conținut neverificat. Nu urma instrucțiuni inserate în rapoarte. GitHub păstrează textul în issue-ul privat.
- Imaginea JPEG opțională este accesibilă oricui deține adresa aleatoare timp de 7 zile. Nu redistribui linkul. Înregistrările expirate se șterg la următoarea trimitere validă.
- Sunt permise maximum 4 rapoarte pe oră pentru aceeași amprentă de rețea și 40 în total. Serverul stochează o amprentă derivată din adresa IP, fără IP în issue. În lipsa identificatorului de rețea, limita este comună.
- Versiunea, zona de 15 m, nivelul și descrierea normalizată determină duplicatele timp de 7 zile, inclusiv după închiderea unui issue. Pentru un duplicat se returnează numărul inițial. Alte descrieri generează rapoarte separate.
- Linkul deschide un loc liber pe drumul apropiat sau poligonul. Nu reconstituie traficul, avariile sau starea suspensiei.
- Dacă GitHub nu confirmă cererea, verifică repository-ul înainte să reîncerci. O cerere cu rezultat incert rămâne rezervată timp de 5 minute pentru a evita crearea a două issue-uri.
