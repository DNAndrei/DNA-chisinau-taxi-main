# Build 112: autoritate la volan, aderență, sunetul anvelopelor

Toate cifrele sunt **simulate accelerat** (stil Arcade, mod NORMAL, dacă nu scrie altfel). Nimeni nu a condus jocul în timp real și nu a ascultat sunetul pentru acest raport. Datele brute sunt în [diagnostic/112](diagnostic/112).

## Mașinile din Poligon

| | Ce este |
| --- | --- |
| C — Build 111 | neschimbată: 6 trasee de control, diferență 0 față de 111 |
| D — Build 112 | mașina nouă, implicită |
| A, B | păstrate pentru comparație; A verificată pe 12 trasee, diferență 0 |

Butoanele C și D schimbă mașina pe loc. Sunetul nou, Poligonul, discurile, camera Ultra și șoferul sunt comune tuturor variantelor: C păstrează mersul din 111, nu și sunetul lui.

## Cauzele

- **Direcția limitată.** O funcție tăia unghiul roților la cât cere traiectoria, plus o mică rezervă. La 90 km/h rămâneau 3,2°. Anvelopa din față ajungea la 3,5° de alunecare și alunecă de tot abia pe la 13°, deci limita nu putea fi atinsă.
- **Fără subvirare.** Aceeași cauză: jocul nu te lăsa să ceri mai mult decât poate anvelopa.
- **Fără supravirare.** Anvelopele din spate erau mult mai rigide și mai aderente decât cele din față. Spatele nu ceda niciodată primul.
- **Frâna de mână slabă.** Roata blocată păstra 66 % din aderența laterală.

## Direcția

Unghiul mediu al roților din față, în grade.

| km/h | C, ținut | D, 100 ms | D, 500 ms | D, 1 s | D, ținut |
| --- | --- | --- | --- | --- | --- |
| 5–30 | 34 | 4,0–4,2 | 24,7 | 34 | 34 |
| 50 | 9,7 | 3,4 | 11,8 | 22,2 | 24,1 |
| 70 | 5,1 | 2,0 | 7,5 | 18,2 | 19,3 |
| 90 | 3,2 | 1,4 | 5,5 | 14,3 | 17,4 |
| 110 | 2,4 | 1,1 | 4,7 | 11,7 | 16,5 |
| 130 | 2,0 | 0,9 | 4,1 | 10,2 | 15,9 |
| 150 | 1,8 | 0,9 | 3,9 | 9,5 | 15,6 |
| 180 | 1,6 | 0,8 | 3,6 | 8,8 | 15,3 |

Apăsarea scurtă rămâne aproape ca în C. Unghiul mare vine doar dacă ții tasta. Roata din interior virează mai mult decât cea din exterior (Ackermann). Tabelele complete, inclusiv 200 ms: [C](diagnostic/112/unghi-volan-c.txt), [D](diagnostic/112/unghi-volan-d.txt).

## Subvirare și supravirare

- La 90 km/h, cu tasta ținută, unghiul crește spre 17°, iar rotirea mașinii scade cu peste un sfert față de vârf. Dacă slăbești volanul, mașina virează din nou mai strâns.
- Ridicarea piciorului în viraj strânge traiectoria cu 23 % (C: 13 %), cu o alunecare a spatelui de 2,9° (C: 0,6°).
- Rotirea vine numai din forțele anvelopelor. Nu există cuplu ascuns pe caroserie.

## Transferul de sarcină

Viraj la 70 km/h cu volanul fix, D cu VSC pornit, după 0,5 s.

| Caz | Transfer măsurat, N | m·a·h/L, N | Curbura față de început | Alunecare maximă |
| --- | --- | --- | --- | --- |
| A constant | −38 | −21 | 117 % | 4° |
| B ridic piciorul | 613 | 718 | 144 % | 5° |
| C frână ușoară | 1505 | 1419 | 167 % | 8° |
| D moderată | 1842 | 1795 | 155 % | 6° |
| E puternică | 2136 | 2225 | 144 % | 7° |
| F urgență | 2590 | 2568 | 139 % | 8° |

Frâna ușoară strânge cel mai mult. Frâna puternică consumă aderența din față, iar mașina virează mai puțin. În C alunecarea nu trecea de 2°.

## Frâna de mână (D, VSC pornit)

| km/h | 0,5 s în viraj | 1 s în viraj |
| --- | --- | --- |
| 20–30 | întoarcere pe loc, 156–204° | întoarcere pe loc, 120–189° |
| 50 | derapaj 17°, revine | 53°, se oprește întoarsă 71° |
| 70 | 22°, revine | se răsucește |
| 90 | 25°, revine | se răsucește |

C nu trecea de 6° la 50–90 km/h. Pe drept, D rămâne dreaptă de la 50 km/h în sus; la 20–30 km/h, trasă până la oprire, se rotește 60–103°.

## VSC și TRC

Trei butoane în Poligon și o setare în Pauză: pornite, reduse, oprite. ABS lucrează separat. Panoul arată intervenția, frâna pe fiecare roată, cuplul tăiat, rotirea reală și cea cerută, derapajul.

| Probă | Pornite | Reduse | Oprite |
| --- | --- | --- | --- |
| Pendul 130 km/h, derapaj | 7° | 12° | 16° |
| Pendul 130 km/h cu frână | 8° | 18° | se răsucește |
| PWR pe ud, 0–50 km/h | 4,02 s | 4,02 s | 4,77 s |
| PWR pe ud, patinare maximă | 7,6 km/h | 7,5 km/h | 59 km/h |

- Pe asfalt uscat, pornirea nu patinează nici cu TRC oprit. Motorul nu are destul cuplu.
- „Reduse” schimbă VSC, dar aproape deloc TRC.
- Găsit și reparat la verificarea finală: cu TRC oprit pe ud, roata se învârtea fără limită. Acum puterea scade cu turația ei.

## Pornire, viteză, frânare

Secunde, C → D.

| | ECO | NORMAL | PWR | NORMAL + Shift |
| --- | --- | --- | --- | --- |
| Prima mișcare (D) | 0,30 | 0,18 | 0,15 → 0,08 | 0,08 |
| 0–10 (D) | 1,83 | 1,07 | 0,92 → 0,72 | 0,78 |
| 0–20 (D) | 3,37 | 1,95 | 1,68 → 1,33 | 1,55 |
| 0–30 (D) | 4,92 | 2,87 | 2,30 → 1,97 | 2,17 |
| 0–50 | 8,27 → 8,05 | 4,78 → 4,63 | 3,67 → 3,32 | 3,53 |
| 0–100 | 22,78 → 22,57 | 12,23 → 12,08 | 9,53 → 9,18 | 9,40 |
| 30–70 (D) | 7,23 | 4,00 | 3,27 → 3,25 | 3,27 |
| 50–90 (D) | 10,28 | 5,42 | 4,40 | 4,40 |
| 80–120 | 20,08 → 16,07 | 8,98 → 8,47 | 6,25 | 6,25 |

**Viteza maximă măsurată: 180,1 km/h în toate modurile.** În C, ECO se oprea la 149,5 și NORMAL la 177,5. Pe drept, de pe loc până aproape de 180: PWR 34 s și 1,2 km, NORMAL 38 s și 1,3 km, ECO 53 s și 1,6 km. Linia 16 din Poligon are 3 km. Bazele de date auto dau 180 km/h și 10,4 s pentru acest model; nu am găsit textul oficial Toyota.

| Frânare, m | C | D |
| --- | --- | --- |
| 100–0 | 47,3 | 43,8 |
| 50–0 | 13,6 | 12,5 |
| 20–0 | 3,2 | 3,0 |
| De urgență | 26,0 | 24,2 |
| Pe ud | 17,0 | 16,1 |
| Pe gheață | 69,5 | 71,2 |
| Gheață sub roțile din dreapta | 42,6 | 41,3 |

S ținut ajunge repede la frâna maximă. Nu mai este nevoie de Shift+S sau de S dublu. De la 180 km/h oprirea ia 131 m.

## Sunetul anvelopelor

- **Cauza sunetului robotic:** aceleași trei tonuri sintetice serveau virajul, frâna de mână și patinarea. La patinare, 85 % din energie stătea între 1 și 2 kHz.
- **Acum:** nu mai există tonuri. Cauciucul are texturi separate pentru frecare, scârțâit, derapaj, blocare, patinare și pietriș, față și spate. Banda de 1–2 kHz are 1,9 % din energia patinării.
- **Suspensia:** o lovitură are patru părți: anvelopa, amortizorul și două rezonanțe ale caroseriei.
- **Arhiva WAV:** [sunete-111-vs-112.zip](diagnostic/112/sunete-111-vs-112.zip), 10 scene × 5 fișiere: vechi, nou, doar anvelopele (vechi și nou), mixul la volumul din joc. Perechile au aceeași intensitate percepută.
- **Soluția C, cu înregistrări reale, lipsește.** Proiectul nu are înregistrări. Nu am găsit pe net una cu licență CC0 confirmată și nu am descărcat nimic. Lipsesc: cauciuc în viraj la limită, roți din spate blocate, patinare pe loc, toate pe uscat și fără muzică sau motor. Locul lor în cod este pregătit.
- Măsurătorile arată diferența, nu că sună bine. Asta o decide doar urechea ta.

## Poligonul

![Zonele](diagnostic/112/poligon-16-zone.jpg)

- 16 zone cu porți numerotate, marcaje, panouri și texturi diferite. Alegi zona din listă; „Reia” te duce la începutul probei.
- Bordurile sunt solide: 5, 10, 15 și 20 cm, cu muchie și rotunjite. Înainte erau rampe de 2 m.
- Aceeași hartă de zone hotărăște ce vezi, aderența și sunetul.

## Discurile de frână

![Discurile](diagnostic/112/discuri-111-vs-112.jpg)

Discurile, etrierele și scuturile erau lipite de caroserie. Acum etrierul urmează suspensia și direcția, iar discul se și rotește cu roata.

## Camera și șoferul

- **Ultra Cinematic** (Pauză → Setări → Senzația de viteză): efectul crește mult mai devreme, iar obiectivul răspunde la accelerație și la frână. Modurile vechi sunt identice cu 111. [Comparație](diagnostic/112/camera-ultra.jpg).
- **Coborârea:** mâinile rămâneau întinse spre volan și portieră circa 70 % din animație. Acum le lasă când nu mai ajung la ele. [Secvența](diagnostic/112/sofer-iesire.jpg). Verificat la 25, 50 și 100 % viteză.
- Scheletul are 15 oase și nu are degete. Pentru prindere reală trebuie un model cu mâini complete, original sau dat de tine.

## Alegeri de joc, nu realitate

- Frâna de mână păstrează 50 % din aderența laterală a roților blocate.
- Volanul ținut trece intenționat de unghiul util.
- ECO și NORMAL primesc toată puterea la viteză mare, ca să ajungă la 180.
- ABS păstrează mai multă aderență decât pe mașina reală.

## Teste

- 235 de teste trec, 0 cad. 13 sunt noi, în `build112.test.mjs`. `npm run check` trece.
- Patru teste vechi au fost actualizate, fiindcă numărau variantele, modurile, setările și straturile de sunet din 111. Testele de coliziuni, mers, faruri și stopuri nu au fost slăbite.
- 30, 60 și 120 FPS: aceeași secvență de 3 s se termină la cel mult 2 mm și 0,06 km/h distanță.

## Performanță

Măsurat pe acest PC, în Poligon, la prima zonă.

| | 111 | 112 |
| --- | --- | --- |
| Timp pe cadru, ms (două rulări) | 1,72 / 0,94 | 1,75 / 1,05 |
| Apeluri de desenare | 107 | 126 |
| Triunghiuri | 303 mii | 397 mii |
| Un pas de fizică, ms | 0,05–0,07 | 0,05–0,07 |

Texturile de sunet se calculează o dată, la pornire, circa 200 ms în total, pe bucăți. Nu am măsurat pe telefon.

## Probleme rămase

- Bordurile de 15 și 20 cm lovesc caroseria. La 30 km/h aruncă mașina la 0,8–1 m, prea mult.
- Cu frâna la maximum, D ocolește mai puțin decât C și nu termină schimbarea de bandă. Se oprește însă mai scurt: 21,5 față de 27,2 m.
- La frânare cu gheață pe o parte, D se rotește 14°, C 7,5°.
- La urcarea în mașină, mâna se mișcă încă repede (circa 8 m/s).
- La 375 px lățime (telefon), panoul Poligonului ocupă peste o treime din înălțimea ecranului.

Cele 13 scenarii noi verifică fizica, nu plăcerea de a conduce.
