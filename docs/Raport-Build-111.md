# Build 111: dinamică, senzație de viteză, sunet, șofer

Toate cifrele sunt **simulate accelerat** (32 de scenarii, stil Arcade, mod NORMAL). Nimeni nu a condus jocul și nu a ascultat sunetul pentru acest raport. Tabelul complet: [comparatie-abc.txt](diagnostic/111/comparatie-abc.txt), [drum-referinta.txt](diagnostic/111/drum-referinta.txt).

## Configurații

| | Ce este |
| --- | --- |
| A — Original | mașina din Build 109/110, neschimbată, cu camera ei |
| B — Experimental | proba din 110, păstrată doar pentru comparație |
| C — Refined Hybrid | mașina nouă, implicită; `dist/jolt/refined.mjs` |

Se aleg în Poligon. Alegerea se păstrează.

## Comparație

| Măsurătoare | A | B | C |
| --- | --- | --- | --- |
| 0–50 / 0–100 km/h, s | 4,67 / 12,47 | 4,67 / 12,47 | 4,78 / 12,23 |
| 50–0 / 100–0 km/h, m | 10,2 / 38,1 | 12,1 / 44,3 | 13,6 / 47,3 |
| Salt de accelerație la oprire, m/s² | 10,6 | 9,1 | 3,1 |
| La oprire lină, m/s² | 20,8 | 15,5 | 1,9 |
| Acceleratie laterală maximă, m/s² | 11,3 | 9,2 | 7,9 |
| Înclinare în viraj, ° | 0,16 | 2,6 | 3,4 |
| Bordură, vârf vertical, m/s² | 15,3 | 2,2 | 2,4 |
| Denivelare, vârf vertical, m/s² | 5,3 | 3,9 | 3,1 |
| Schimbare de bandă, depășire, m | 0,22 | 0,20 | −0,02 |
| Aderență stânga/dreapta diferită, oprire, m | 24,2 | 27,7 | 42,6 |
| Oprire pe ud / gheață, m | 13,5 / 45,7 | 15,7 / 51,1 | 17,0 / 69,5 |
| Porniri și opriri ale motorului, menținând 50 km/h | 56 | 56 | 1 |

### De ce crește distanța de oprire

Aceeași comandă, asfalt uscat, 50–0 km/h, ABS pornit.

- **A → B (10,2 → 12,1 m).** Schimbate pe rând pornind de la A: aderența +1,34 m, apăsarea mai mică a pedalei +0,55, creșterea mai lentă a presiunii +0,22, suspensia +0,13, împărțirea presiunii +0,09, setările ABS 0. Efectele nu se adună perfect.
- **C (13,6 m).** Cu pedala instantanee ar opri în 11,4 m, deci 2,2 m vin din frâna progresivă. Cu aderență mai mare cu 10% ar opri în 13,1 m.
- Shift+S, sau S apăsat de două ori repede, face frâna să crească mult mai repede.

### Bordura „de 7 ori mai blândă” din B

S-a redus **accelerația verticală maximă a caroseriei**: 15,3 → 2,2 m/s². Cauza nu este amortizarea, care în B este mai mică. Bara stabilizatoare foarte rigidă din A arunca toată caroseria când urca o singură roată. În C bara este o forță proporțională cu diferența stânga–dreapta.

## De unde vin valorile

- **Toyota:** ampatament 2,70 m, ecartament 1,525 / 1,520 m.
- **Estimări inginerești:** arcuri, amortizare, bare, rigiditatea și aderența anvelopelor, repartizarea greutății 61/39.
- **Decizii de gameplay:** viteza mâinilor pe volan, progresia pedalelor, viteza maximă de înaintare lentă (6 km/h), recuperarea la ridicarea piciorului.

## Fizică

- Anvelope cu un singur buget de aderență, împărțit între tracțiune, frână și viraj. Rezistența la rulare este separată.
- Arc, amortizor și limitator la fiecare roată; bare față/spate cu valori diferite.
- VSC pe frâna fiecărei roți și pe cuplu; TRC frânează roata care patinează. Martorul din bord se aprinde doar când lucrează. Asistența Arcade, care împingea direct caroseria, este scoasă din C.
- După o oprire cu S mașina stă. O apăsare scurtă pe W pornește mersul lent în D. Space rămâne frâna de mână.
- Drumul de referință din Poligon: neted, uzat, rosturi, capace, denivelări, limitator, borduri, ud. Roțile, sunetul și camera citesc aceeași suprafață. **Străzile orașului nu au fost schimbate.**

## Cameră și viteză

- FOV 30:+0 … 180:+12. Blur la margini într-o singură trecere, centrul și taxiul rămân clare.
- Pauză → Setări → Senzația de viteză: Dezactivată, Naturală, Cinematică, Intensă, plus cinci comutatoare și „mișcare redusă”.
- Efectele funcționează numai cu șasiul C.
- Viraje rapide A-D-A-D la 60 km/h: imaginea se rotește cel mult 0,2° pe cadru.

## Sunet

- Pulsul la frecvența roții, 110 → 111: 20 km/h 10,4 → 1,2%; 30: 15,3 → 2,3; 50: 14,3 → 1,7; 70: 15,7 → 1,8; 90: 4,5 → 1,6; 130: 4,3 → 0,7. Viteză constantă. La accelerare, ridicarea piciorului și frânare pulsul nu are o măsurătoare separată.
- Motorul termic, invertorul și rulajul sunt **sinteză**, nu înregistrări.
- Înregistrări care ar schimba cel mai mult rezultatul: motor 2ZR-FXE la ralanti, la sarcină mică și mare; invertor/MG2 la accelerare și la regenerare; rulaj pe asfalt neted și aspru, din habitaclu și de afară; scârțâit; suspensie peste rost și bordură; portieră.

## Șofer

- Modelul `trevor_gta_5.glb` nu are schelet și nici animații; fișierul original este neatins. Scheletul de 15 oase este calculat în joc. Modelul mașinii nu avea scaune în față; au fost adăugate.
- `dist/driver-rig.mjs`: tălpi pe pedale, mâini pe volan, ieșire 2,15 s și intrare 2,35 s, tălpi potrivite cu terenul (verificat pe o pantă de 12°).
- **Rămas pentru un build separat:** degete, ponderi mai bune la umeri și șolduri, clipuri animate, ieșirea animată prin dreapta (acum apare direct afară), modul de diagnostic al scheletului.

## Verificări

- `npm test` și `npm run check`.
- Traseul urban în 14 pași, condus de script în A, B și C la 30, 60 și 120 FPS: fără valori invalide, C stă pe loc după oprire.
- A dă aceleași rezultate ca Build 110; singura diferență, de ordinul 1e-11 m, apare după schimbarea și revenirea configurației.
- `economy.mjs`, `orders.mjs`, `hud.mjs`: identice cu Build 110.
- Timp pe cadru, RTX 3070 Ti, 1024×768: 110 circa 1,9 ms, 111 circa 2,3–3,1 ms. Telefoanele nu au fost măsurate.

## Limite cunoscute

- La peste 100 km/h C virează mai larg (subvirează). La 30 și 60 FPS fizica are același pas; la 120 FPS cifrele de accelerație citite pe cadru sunt mai mari din cauza interpolării, nu a mașinii.
- Oprirea cu roțile stânga și dreapta pe suprafețe diferite este lungă (42,6 m): ABS ține mașina dreaptă în locul distanței.
- Panoul „FRÂNĂ / 100 KM/H” din Poligon pâlpâie în unele cadre. Exista și în 110.
