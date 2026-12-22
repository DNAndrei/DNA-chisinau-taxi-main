# Build 110: diagnostic, calibrare și audit electronic

## Pe scurt

### Ce am descoperit

- **Suspensia este de fapt blocată.** Barele stabilizatoare sunt atât de rigide încât caroseria se înclină doar 0,16° în virajul cel mai strâns. De aici vin lipsa de greutate și lovitura seacă la bordură.
- **Mașina ține prea bine.** Virează cu 1,16 g pe uscat. Pentru o mașină de familie mă aștept la 0,8–0,9 g (estimare inginerească, nu cifră Toyota).
- **Frâna ajunge aproape de maxim în 0,18 s**, la orice apăsare pe S. De aceea este greu de dozat.
- **TRC-ul existent încurcă la o pornire dificilă.** Cu o roată pe gheață și putere maximă, mașina nu ajunge la 30 km/h nici în 8 secunde. Fără TRC ajunge în 3,35 s.
- **Rulajul are un puls artificial**, o dată la fiecare rotație a roții. Este principalul suspect pentru „mocăniță”, dar numai urechea ta poate confirma.

### Ce am implementat

- Un buton **Diagnostic** în poligon, cu panou simplu și panou tehnic.
- 32 de teste automate, înregistrare și export, trei variante de mașină (A, B, C) și un test orb.
- Comparația audio A/B, cu fiecare sunet pornit sau oprit separat.
- Doi martori noi în bord, legați de starea reală: alunecare (TRC sau VSC lucrează) și frână de mână.
- În oraș, mașina și sunetul au rămas cele din Build 109.

### Ce trebuie să observ când conduc

Intră în poligon, apasă **Diagnostic**, apoi **Mașina**. Condu câte două minute cu Original și cu B, la 20–50 km/h.

1. Simți caroseria așezându-se în viraj și la frânare?
2. Poți opri lin, fără să smucească?
3. Volanul rămâne ușor de controlat?

Notează la **Părerea ta**. Un clic pe o propoziție este de ajuns.

### Ce trebuie să ascult

Ascultă întâi fișierul de 50 km/h, apoi pe cel de 20 și pe cel de 90. Fiecare conține același drum în ordinea A, B, A, B. A este sunetul actual, B este fără puls. Întrebarea este una singură: **dispare mocănița în B?**

### Ce variantă recomand și de ce

**B · Echilibrat.** Are caroserie vie, frână mai ușor de dozat și lovitura la bordură de șapte ori mai mică. Accelerația rămâne aceeași. Prețul: oprește de la 50 km/h în 12,1 m, față de 10,2 m. C are o notă totală puțin mai mare, dar iartă mai puțin pe ud. Pe tastatură aleg B.

### Ce decizie am nevoie să iei

1. Dispare mocănița în varianta audio B?
2. Pornim Build 111 de la varianta B, sau alta ți s-a părut mai bună?

## Cum citești cifrele

| Literă | Înseamnă |
| --- | --- |
| A | date oficiale Toyota, verificate |
| B | valori măsurate în joc |
| C | aproximări inginerești |
| D | alegeri de gameplay |
| E | ipoteze de confirmat |

Toate testele sunt **simulate accelerat**. Nu am condus jocul în timp real și nu am ascultat fișierele. Browserul în care am verificat panoul desenează doar 2–4 cadre pe secundă, deci nici fluiditatea reală nu este măsurată.

## Referința Build 109 și variantele

Stil Arcade, mod NORMAL, 60 FPS (B).

| Măsurătoare | Original | A Confort | B Echilibrat | C Simulare |
| --- | --- | --- | --- | --- |
| 0–50 km/h | 4,67 s | 4,67 s | 4,67 s | 4,67 s |
| 0–100 km/h | 12,47 s | 12,47 s | 12,47 s | 12,47 s |
| 50–0 km/h | 10,2 m | 12,2 m | 12,1 m | 12,8 m |
| Accelerație laterală maximă | 11,3 m/s² | 9,8 m/s² | 9,2 m/s² | 8,2 m/s² |
| Înclinare în viraj strâns | 0,16° | 4,1° | 2,6° | 2,9° |
| Derivă la derapaj provocat pe ud | 8,0° | 8,2° | 9,9° | 13,9° |
| Notă confort | 13 | 58 | 55 | 62 |
| Notă mișcarea caroseriei | 24 | 76 | 77 | 83 |
| Notă precizie | 76 | 73 | 62 | 66 |
| Notă recuperarea aderenței | 99 | 81 | 80 | 66 |
| Notă totală | 68 | 79 | 79 | 81 |

Notele au praguri alese de mine (C și D). Ele ordonează variantele, dar nu înlocuiesc părerea ta. A, B și C pierd din precizie și din recuperare față de original. O parte din scăderea la precizie vine din testul „Frânare și evitare”, unde nu mai ajung până la capătul manevrei.

Toyota indică 10,4 s pentru 0–62 mph (A, dosar de presă UK 2009). Jocul are 12,47 s în NORMAL până la 100 km/h. Nu am schimbat acum puterea.

## Audit ABS, EBD, BA, VSC, TRC, pornire în rampă, regenerare

Sursa pentru coloana Toyota: documentația de service Prius 2010, „Brake control system: details” (A).

| Sistem | Toyota | În joc | Fizic? | Pe roată? | Martor | Ce lipsește |
| --- | --- | --- | --- | --- | --- | --- |
| ABS | da, cu EBD | da, activ | da | da, 4 canale | da | nimic urgent |
| EBD | da, după sarcină și în viraj | nu | – | – | – | împărțirea față–spate este fixă |
| Asistență la frânare | da, după viteza și forța apăsării | nu | – | – | – | pe tastatură nu există forță de apăsare |
| VSC | da, subvirare și supravirare | parțial, doar în stilul Echilibrat | da | o roată din față | alunecare | subvirarea, tăierea de cuplu, referința corectă |
| TRC | da, frână pe roată și cuplu redus | parțial | da | nu, taie ambele roți | alunecare | frâna pe roata care patinează |
| Pornire în rampă | da, circa 2 s | nu | – | – | – | există doar o reținere automată la oprire |
| Regenerare | da, cooperativă | da | aproximare | puntea față | bara CHG | – |
| Asistența Arcade | nu există | da, stil Arcade | **nu** | – | – | de înlocuit cu VSC |

### Ce am măsurat pornind și oprind fiecare sistem (B)

- **ABS** este cel mai util. Pe drum jumătate înghețat, fără el mașina se rotește 64°, cu el 5,7°.
- **TRC** taie cuplul comun, deci oprește și roata care are aderență. La testul de pornire a tăiat repetat de 63 de ori.
- **VSC** (stilul Echilibrat) reduce derapajul la 100 km/h de la 47,8° la 26,4°. Nu intervine fals în viraje curate. Modelul lui de referință nu se potrivește însă cu mașina.
- **Asistența Arcade** împinge caroseria lateral, fără să treacă prin anvelope. În mersul normal aproape nu contează (sub 0,05 m/s²). La un derapaj cu frâna de mână la 100 km/h reduce deriva de la 32,2° la 17,8°. **Nu am eliminat-o.** O păstrăm până când VSC trece aceleași teste.
- **Interacțiuni:** regenerarea cedează etrierelor când lucrează ABS. TRC și VSC nu se coordonează între ele.

## Bordul

Existau: ABS, motor, faruri, semnalizări, READY, EV, ECO, PWR, CHG, baterie și combustibil. Am adăugat doar doi martori:

- **Alunecare:** clipește când TRC sau VSC lucrează și rămâne aprins dacă unul este oprit pentru test. Toyota îl descrie la fel (A).
- **Frână de mână:** aprins cât ții Space.

Rămân neadăugați, pentru că nu ar reflecta nimic real: TRC OFF, VSC OFF și avertizarea sistemului de frânare. Nu am găsit nicio dovadă oficială de buton VSC OFF pe acest model.

Stările sunt definite: neimplementat, inactiv în acest stil, oprit pentru diagnostic, pregătit, lucrează. Defecțiunea nu este simulată. Bordul are deja o autotestare la pornire.

## Diagnosticul „mocăniței”

Cât de adânc pulsează volumul total, în ritmul roții (B):

| Viteză | Ritmul roții | A (actual) | B (fără puls) |
| --- | --- | --- | --- |
| 20 km/h | 2,9 Hz | 11,0% | 0,2% |
| 30 km/h | 4,3 Hz | 15,6% | 1,7% |
| 50 km/h | 7,2 Hz | 14,8% | 1,1% |
| 70 km/h | 10 Hz | 14,8% | 1,2% |
| 90 km/h | 12,8 Hz | 5,3% | 2,2% |
| 130 km/h | 18,3 Hz | 5,8% | 0,2% |

- Volumul celor două variante este egal, cu o diferență sub 0,02 LU.
- Rezultatul este același din interior, din exterior și la 30, 120 sau 144 FPS.
- **Al doilea suspect (E):** dacă ții viteza apăsând scurt W, motorul pe benzină pornește și se oprește de circa 1,5 ori pe secundă.
- **Al treilea suspect (E):** la 5 km/h, avertizarea pentru pietoni pulsează lent, la 0,7 Hz. Ea rămâne și în B.

Mixajul din oraș nu este schimbat. Cauza rămâne neconfirmată până asculți tu.

## Arhitectura propusă pentru VSC și TRC

Se implementează într-un build separat. Acum există doar observatorul, care calculează și nu acționează.

1. **Intrări:** viteza, unghiul real al roților, turația fiecărei roți, rotirea și accelerația laterală, deriva estimată, sarcina și contactul fiecărei roți, frâna, accelerația și aderența.
2. **Referință:** rotirea dorită vine din unghiul roților și viteză, limitată de aderență. Constanta măsurată pe această mașină este 15000 m²/s². VSC-ul actual folosește 620.
3. **Diagnostic:** șase situații distincte: subvirare, supravirare, roată motoare care patinează, roată blocată, pierdere de aderență la frânare, aderență diferită stânga–dreapta.
4. **Decizie:** praguri separate de intrare și ieșire, creștere treptată, limită de cuplu și un timp minim între schimbări, ca să nu oscileze.
5. **Acțiune, numai prin roți:**
   - subvirare: cuplu redus, frână pe roțile din față și pe roata interioară din spate;
   - supravirare: frână pe roțile din exterior;
   - patinare: frână pe roata care patinează, apoi cuplu redus progresiv.
6. **Prioritate:** ABS decide ultimul pe fiecare roată. Regenerarea scade prima. TRC cedează când apeși frâna.
7. **Interzis:** rotire directă a caroseriei, viteză laterală anulată, aderență infinită, corecții instantanee.

TRC trebuie să deosebească patinarea de diferența normală de turație în viraj, folosind raza virajului. Tăierea de cuplu trebuie filtrată înainte de sunet, ca motorul să nu pulseze.

**Condiția de acceptare:** VSC nou trebuie să egaleze sau să depășească asistența Arcade la „Revenire după derapaj”, „Supravirare provocată” și „Testul elanului”. Abia apoi asistența se poate retrage.

## Probleme confirmate

1. Bare stabilizatoare mult prea rigide. Pe bordură, 15,3 m/s² față de circa 2 m/s² în variante.
2. Aderență peste cea a unei mașini de familie.
3. Frână la fel de bruscă la orice apăsare.
4. TRC blochează pornirea cu o roată pe gheață.
5. VSC lipsește din stilul Arcade și nu corectează subvirarea.
6. Asistența Arcade acționează direct pe caroserie.
7. Frânarea și virajul simultane folosesc până la circa 122% din aderența disponibilă. Pe o anvelopă reală, cele două se împart.
8. Motorul pe benzină pornește și se oprește des la viteză menținută din tastă.
9. Comportamentul suspensiei depinde de pasul fizicii (detalii mai jos).

## Verificări înainte de Build 111

| Verificare | Rezultat | Oficial (A) |
| --- | --- | --- |
| Ampatament în fizică | 2,86 m | 2,70 m |
| Ampatament în modelul 3D | 2,755 m | 2,70 m |
| Ecartament în fizică | 1,54 m | 1,525 m față, 1,520 m spate |
| Ecartament în modelul 3D | circa 1,50 m | la fel |
| Raza roții, fizică și model | 0,307 m și 0,321 m | neverificat |
| Masa | 1450 kg | 1370–1420 kg |
| Centrul de masă | circa 0,55 m de la drum, la mijlocul axelor | fără cifră oficială găsită |
| Inerție: tangaj, girație, ruliu | 2576, 2418, 608 kg·m² | fără cifră oficială găsită |

Roțile desenate nu stau exact unde calculează fizica. Diferența este de 2–8 cm pe fiecare punte.

**Barele stabilizatoare se pot calibra. Nu trebuie rescrise.** În virajul strâns, valoarea 4400 dă 0,16°, 300 dă 1,5°, 200 dă 1,9° și 100 dă 2,5°.

**Numărul nu înseamnă N/m.** Aceeași mașină, simulată cu alt pas de fizică, dă:

| Pas | Înclinare, original | Înclinare, B | 50–0, original | 50–0, B |
| --- | --- | --- | --- | --- |
| 60 Hz (jocul) | 0,16° | 2,63° | 10,25 m | 12,14 m |
| 120 Hz | 0,32° | 3,53° | 10,11 m | 11,65 m |
| 240 Hz | 0,60° | 4,12° | 9,91 m | 11,43 m |

Jocul rulează mereu la 60 Hz, deci valorile rămân valabile. Dacă schimbăm vreodată pasul, suspensia trebuie recalibrată. Numărul de cadre pe secundă nu contează: la 60, 120 și 144 FPS rezultatele sunt identice, iar la 30 FPS diferă un singur test, cu 4%, din cauza duratei apăsării tastei.

**Rămân de verificat:** amortizarea separată la comprimare și la destindere și punctele de aplicare a forțelor.

## Propunere tehnică Build 111

1. Bare, arcuri și amortizare pornind de la varianta aleasă de tine.
2. Ampatament 2,70 m, roți vizuale și fizice în același loc, masa corectată, apoi recalibrare completă.
3. Frână cu progresie: apăsare scurtă blândă, apăsare ținută până la maxim. **S rămâne frâna de urgență, Space rămâne frâna de mână.**
4. Aderență mai apropiată de realitate, cu frânare și viraj care împart aceeași rezervă.
5. Camera nu se schimbă în același build, ca să știm ce anume simți.
6. După fiecare pas: cele 32 de teste și comparația cu referința 109.

## Planul actualizat

| Build | Conținut | Stare |
| --- | --- | --- |
| 110 | diagnostic și audit | gata |
| 111 | suspensie, geometrie, frână, aderență | aprobat conceptual, așteaptă părerea ta |
| 112 | VSC, TRC, EBD; apoi retragerea asistenței Arcade | propunere |
| 113 | sunet, pe baza confirmării tale, și logica motorului pe benzină | propunere |
| 114 | cameră și senzația de viteză | propunere |

Dacă mocănița dispare în B, corecția de sunet poate intra mai devreme, separat.

## Teste și performanță

- **206 teste trecute** (193 vechi, 13 noi). Verificarea proiectului trece.
- **Echivalență cu 109:** 24 de trasee a câte un minut, în ambele stiluri, toate modurile, uscat și ud. Rezultatele sunt identice bit cu bit, cu diagnosticul oprit și cu înregistrarea pornită.
- **Cost:** panoul nu se încarcă deloc până nu apeși butonul. Înregistrarea adaugă circa 0,004 ms pe pas de fizică. Telemetria ocupă 11 MB doar cât panoul este încărcat. Am măsurat și circa 166 de octeți alocați pe pas, adică 10 KB pe secundă, numai cu panoul deschis.
- Două teste existente au fost adaptate: cel din 109 acceptă acum și build-uri mai noi, iar cel al setărilor cunoaște cheia nouă pentru observații.

## Limitări

- Confortul pasagerului este o notă experimentală. Nu influențează banii, ratingul sau comenzile.
- Setul complet de teste dă mereu aceleași cifre. Un test rulat separat poate diferi puțin, de regulă sub 3%, pentru că resetarea păstrează turația roților. Așa era și în 109.
- Gheața, rampa și drumul cu aderență diferită există doar pe pista de test, nu în oraș.
- Nu există sunet de ambianță urbană. Suspensia și loviturile împart un canal, iar motorul electric și invertorul sunt două tonuri ale aceleiași voci.
- Sunetele din telemetrie sunt nivelurile cerute mixerului. Nivelul real se măsoară în fișierele WAV.
- Mutarea jocului pe alt pas de fizică nu este pregătită.
