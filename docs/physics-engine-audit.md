# Audit motor fizic și baseline (build 102 → 103)

Măsurat pe 22 decembrie 2026, Node 24, Windows, pas fix de 60 Hz, asfalt plan (`handling.test.mjs`).

## Baseline și Faza 2

| Profil | 0–100 km/h: înainte / acum | 100–0 km/h: înainte / acum | Unghi după frâna de mână: înainte / acum |
| --- | --- | --- | --- |
| arcade | 8,02 s / 9,52 s | 36,9 m / 38,0 m | 0,234 / 0,235 rad |
| balanced | 8,42 s / 9,58 s | 37,9 m / 39,6 m | 0,272 / 0,280 rad |
| sim | 8,70 s / 9,67 s | 38,3 m / 40,7 m | 0,315 / 0,337 rad |

Testul de frână de mână: 17 m/s, 0,4 s cu volan și `Space`, apoi 1,5 s liber. În linie dreaptă, frâna de mână oprește acum de la 17 m/s în circa 30 m (înainte 18–23 m), pentru că impulsul artificial `drag` a dispărut.

Două teste vechi au fost ajustate, cu motivul scris în ele: `ismail.test.mjs` (400 de pași în loc de 390, urcarea cu 100 kW este mai lentă) și `chassis.test.mjs` (la al doilea impact ușor, coliziunea nu se mută până nu se consumă jocul barei).

Baseline teste: 100/101. Singurul eșec (`versions.test.mjs`) și `npm run check` cădeau pe Windows din cauza căii `C:\C:\...`, nu din cauza jocului.

## Simboluri verificate în `dist/jolt/core.mjs`

Verificate prin inițializarea modulului, nu prin căutare în text.

| Simbol | Stare |
| --- | --- |
| `SoftBodySharedSettings`, `SoftBodyCreationSettings`, `SoftBodyMotionProperties` | expuse; nu există o clasă numită simplu `SoftBody` |
| `HingeConstraint`, `SixDOFConstraint`, `SwingTwistConstraint`, `PointConstraint`, `DistanceConstraint` | expuse, cu `GetTotalLambdaPosition` |
| `HingeConstraint.GetTotalLambdaRotation`, `GetTotalLambdaRotationLimits` | expuse |
| `FixedConstraint` | **neexpus**. Există doar `FixedConstraintSettings`, deci fără `GetTotalLambdaPosition` pe o prindere fixă |
| `BreakThreshold`, `TireForce` | neexpuse |
| `WheelWV`: viteză unghiulară, alunecare, `GetLongitudinalLambda`, `GetSuspensionLambda` | expuse |
| `WheeledVehicleControllerCallbacksJS.OnTireMaxImpulseCallback` | expus |

Consecință pentru Faza 3: piesele care atârnă folosesc `HingeConstraint`. Lambda este un impuls pe pas: forța este `lambda / dt`, iar pragul de rupere este corectat când `postSteps` împarte pasul.

## Ce am constatat în Jolt

- Când o roată se blochează, Jolt limitează forța anvelopei la restul de cuplu de frână din acel pas. Un ABS care trece des prin blocaj pierdea circa o treime din frânare. Peste 3,5 m/s, cuplul de frână intră acum ca variație a vitezei roții; sub prag și la frâna de mână se folosește frâna Jolt.
- Aderența longitudinală și cea laterală sunt rezolvate separat. Pentru roțile spate blocate, aderența este împărțită după direcția de alunecare.
- Amortizarea liniară implicită (0,05/s) însemna 1,4 m/s² la 100 km/h. Este înlocuită de rezistență aerodinamică (Cd 0,25) și de rulare.
- La 60 Hz un ciclu ABS are 4–5 pași. Pulsația iese la 12–13 Hz; peste 15 Hz ar cere un pas mai mic.

## Faza 3: avarii (build 105)

| Treaptă | Când apare, la un stâlp în colț | Ce se întâmplă |
| --- | --- | --- |
| Piesă în balama | bară de la circa 40 km/h, capotă de la circa 50 km/h | corp Jolt propriu, prins de caroserie; atinge doar lumea statică |
| Piesă ruptă | bară peste circa 55 km/h, sau mai târziu prin forță, frecare ori vânt | același corp, liber; redevine obstacol când a ieșit din gabaritul mașinii |
| Roată îndoită | de la circa 40 km/h | trage de volan, cursă de suspensie mai mică |
| Roată blocată | circa 88 km/h sau lovituri repetate | frânată permanent, anvelopa patinează |
| Roată smulsă | circa 100 km/h | corp separat; butucul coboară cu 6–9 cm și alunecă pe asfalt |

- Ușile cedează la lovituri laterale de la circa 60 km/h.
- Barele stabilizatoare din Jolt sunt aproape rigide: pe trei roți țineau mașina dreaptă sau o făceau să tremure. Se decuplează cât timp lipsește o roată.
- Balamaua se creează la 0,2 s după ultimul impact, ca să nu schimbe rezultatul coliziunii.
- La reset sau reparare se scot întâi constrângerile, apoi corpurile. `damage.test.mjs` verifică numărul de corpuri și memoria WASM.

## ABS pe suprafețe alunecoase (build 105)

- Fereastra de alunecare și durata ciclului cresc când aderența scade: circa 12,5 pulsuri/s pe uscat, 9 pe ud. Pompa audio și camera urmează același ritm.
- Aderență longitudinală nouă: ud 0,55, iarbă 0,34, gheață 0,10.
- În imagine, căderea de turație din fiecare puls este amplificată, fiindcă la scară reală durează două cadre.

## Build 106: frână, cameră, lumini, bord

- **ABS:** cuplu 2050/1020 Nm (față/spate), pedala ajunge la 62% imediat și restul cu 45%/s, doar peste 3,5 m/s; la oprire frâna ține imediat. Fereastra este 0,10–0,22. Pe uscat ABS intră peste 70–75% din pedală. Nu mai există mișcare falsă a caroseriei sau a roților; camera vibrează 1,2 mm (12 mm în 105), iar pompa sună doar la `state.abs.releases`.
- **Poziția desenată:** `state.view` amestecă ultimii doi pași ficși cu `alpha`. Fizica și testele citesc în continuare `state`; numai desenul, camera și aburul citesc `view`. Piesele libere sunt aduse la același moment cu `view.lag`.
- **Burnout:** constantele sunt în `BURNOUT` (`tuning.mjs`). Aderența roților blocate crește cu viteza, deci mașina se stabilizează singură la 2–3,8 km/h pe uscat. Fără impuls și fără plafon de viteză.
- **Faruri:** `installBeam` înlocuiește `getSpotLightInfo` în Three.js, înainte de prima compilare. Toate `SpotLight` din scenă folosesc profilul ECE: `angle` transportă înclinarea, `decay` cota de fază lungă, `distance` raza. La o versiune nouă de Three.js se verifică întâi testul „faruri ECE”. Farurile nu fac umbre, deci lumina trece pe după obstacole joase.
- **Abur:** profilul caroseriei din `body-wind.mjs` este măsurat pe model la fiecare 20 cm.

## Build 107: marșarier, căderi, lichide, bord

- **R → W:** cauza era în `jolt-vehicle.js`: viteza trimisă la e-CVT era limitată la ≥ 0, deci în marșarier transmisia vedea mereu 0 km/h. Nu exista limitator (−105 km/h după 8 s) și nici recuperare. Acum W sub −0,3 m/s apasă frâna de serviciu (`TURNAROUND`), iar marșarierul este limitat prin `HSD.reverseTop`.
- **Cădere:** solverul raporta viteza de după contact, iar `landing` adăuga doar puncte de avarie, fără piese. `crashLanding()` din `city.mjs` folosește ultima viteză 3D din cădere, panta terenului și unghiul mașinii și trimite un impact normal de caroserie (`fall:true`).
- **START/STOP:** `state.engineOn` prin `setEngine()`. `state.pedal` este pedala reală de frână.
- **ABS audio:** două tonuri (104 și 156 Hz), fără zgomot, cu poartă la 0 exact. Condiția este în `pumpRuns()`: supapă activă, pedală apăsată, peste 3,8 m/s.
- **Burnout:** roțile din față sunt cuplate (`BURNOUT.couple`). Fumul gros există doar cu `state.burnout`, după `burnoutStage()`. În rest, limita 0,08–0,22 rămâne.
- **Lichide:** `fluids.mjs` are modelul scurgerilor (pur) și un singur `InstancedMesh` cu număr fix de pete. Servodirecția pierdută scade virajul cu cel mult 30%.
- **Camere:** `camera-views.mjs`. Urmărirea este un filtru amortizat critic; orice cod care scrie direct `ca` mută camera imediat.
- **Portbagaj:** `hatch.mjs`; `loadBay().userData.slots` păstrează locurile pentru două valize.

## Build 108: ABS, denivelări, energie, becuri

- **ABS, cauze:** pragul de alunecare *creștea* pe suprafețe alunecoase (până la ~50% pe gheață); o roată blocată frâna și vira la fel de bine ca una care rulează; steagul „activ” rămânea ridicat după un singur impuls. Acum pragul scade (`slipHigh` .20, `slipIce` .13), supapa duce cuplul la 0 și îl reia de la cuplul măsurat al drumului, iar pierderea de aderență vine din alunecarea măsurată (`SLIDE` în `jolt-vehicle.js`).
- **Capcană Jolt:** alunecarea se citește după ce frâna intră în roată. O curbă de frecare care scade penalizează și ABS-ul, deci `BRAKE_CURVE` rămâne plată.
- **Măsurat la 72 km/h, arcade, pedală plină:** uscat 20,8 m (blocat 22,9), ud 30,2 (36,2), pietriș 28,3, iarbă 36,7, gheață 86,6 (108,7).
- **Pocnituri:** la frângerile profilului de pod o punte pierdea contactul o clipă, iar cursa suspensiei sărea la maximum și înapoi. `createBumps()` ignoră contactul pierdut sub 85 ms, cere o compresie reală și are pauză de 180 ms pe punte. Măsurarea nu mai depinde de FPS.
- **Foșnet la plecare:** înregistrarea de habitaclu din `hybrid.mjs` ajungea la nivel plin la 7 km/h. Acum zgomotul de rulare pornește peste 5 km/h. Straturile noi sunt în `road-audio.mjs` (`ROLL`).
- **Energie:** `drivetrain-ecvt.mjs` ține `soc` (40–80% = 8 liniuțe) și `fuel`. Consumul e real, accelerat de `FUEL.pace` = 14 ori. La două liniuțe motorul pornește și încarcă până la 58%.
- **Moduri:** `DRIVE_MODES` limitează doar W; Shift ocolește limita. Cruise: `createCruise()`.
- **Becuri:** `BULBS` în `lamps.mjs`; `SpotLight.decay` duce ambele becuri (`packBulbs`).
- **Consolă (`\`):** `abs` arată alunecarea, cuplul și motivul pe fiecare roată; `plin` și `rezerva` schimbă combustibilul.

## Build 109: sunet Prius, scârțâit, anvelope, portieră, Trevor

- **„Locomotiva”, cauza:** motorul era o înregistrare (`prius/cabin.wav`) cu ton la 91 Hz, dar cu volumul bătând la 45,6 Hz și ondulând la 3–9 Hz. Redată la 0,62 din viteză, bătaia cobora la ~28 pe secundă. `hybrid.mjs` folosește acum armonici continue ale arborelui (2, 4, 6, 8); variația volumului, măsurată, este 2–5% (înregistrarea: 29%). Fișierul wav a rămas pe disc, nefolosit.
- **e-CVT:** baterie 30–80% (două liniuțe = 40%), încărcare 40→50%; motorul pornește sub 45 km/h doar peste 24 kW la roată și se poate opri sub 74 km/h. Pedala ridicată în mers oprește imediat benzina, chiar și cu bateria jos.
- **Canale audio:** nivelurile sunt funcții pure (`priusMix`, `squealMix`, `roadMix`). VPNS este 0 de la 25 km/h. Înregistrările opționale se declară în `dist/audio/index.json`, ca să nu apară 404 în consolă.
- **Scârțâit:** `jolt-vehicle.js` expune `sideSlip` (m/s, lateral, la contact). Curba laterală Jolt are vârful la 3° (0,052 rad), deci `SQUEAL.angle` începe la 0,055. Sub ~29 km/h virajul nu scârțâie.
- **Roți:** pivoții erau exacți (0,00 mm); anvelopa sursă avea 16 laturi, cu 5,8 mm între colț și mijlocul laturii. `tyre-mesh.mjs` o înlocuiește cu 80 de segmente.
- **Harta:** regula veche oprea mașina la ~40 m de orice drum. `city-limits.mjs` păstrează doar marginea terenului desenat, cu 9 m rezervă.
- **Portieră:** `doors.mjs` integrează unghiul din accelerația mașinii; se prinde sub 4°. Nimic nu o închide automat.
- **Trevor:** GLB-ul nu are schelet sau animații. `glb.mjs` citește glTF 2.0 de bază (fără extensii, skin-uri, Draco), iar `trevor.mjs` calculează oasele, ponderile și pozițiile. Un model cu animații proprii ar cere GLTFLoader.

## Build 110: diagnostic și audit electronic

- Fizica implicită este cea din 109, bit cu bit. Cârligele noi (`onStep`, `probe`, `tune`, `setAid`) sunt pasive.
- **Bare stabilizatoare:** pot fi calibrate, nu trebuie rescrise. Valoarea depinde de amortizare și de pasul de 60 Hz.
- **De corectat în 111:** ampatament 2,86 m față de 2,70 m, bare prea rigide, aderență 1,16 g, frână bruscă.
- **De corectat separat:** TRC taie ambele roți; VSC există doar în Echilibrat; asistența Arcade împinge caroseria direct.
- Detalii: [Raport-Build-110.md](Raport-Build-110.md) și [Diagnostic-vehicul.md](Diagnostic-vehicul.md).

## Build 111: șasiul C

- `dist/jolt/refined.mjs` ține toate valorile și funcțiile pure; `jolt-vehicle.js` le aplică prin preîncărcarea arcurilor și curbele de frecare ale fiecărei roți. Barele Jolt sunt oprite în C.
- A rămâne calea veche, neschimbată. `tune(null)` revine la ea.
- `road-texture.mjs` este singura sursă a denivelărilor, numai pe drumul de referință din Poligon.
- Detalii și cifre: [Raport-Build-111.md](Raport-Build-111.md).

## Build 112: șasiul D

- `REFINED_D` pornește din C și schimbă numai valorile și funcțiile marcate acolo. C rămâne bit cu bit Build 111; `build112.test.mjs` și traseele de control păzesc diferența.
- `slideLimit` dă unghiul la care toată pata din față alunecă. Volanul ținut ajunge la el; apăsarea scurtă rămâne la `steerLimit`.
- În D motoarele se învârt cu roțile, nu cu mașina: o roată care patinează rămâne fără putere la turația lor maximă.
- `proving-ground.mjs` este singura sursă a zonelor, bordurilor și suprafețelor din Poligon. `brake-parts.mjs` desparte frânele de caroserie. `tyre-voice.mjs` ține texturile și amestecul cauciucului.
- Detalii și cifre: [Raport-Build-112.md](Raport-Build-112.md).

## Rapier 0.36+ pentru caroseria jucătorului: merită o ramură R&D?

Sursă: [changelog Rapier](https://github.com/dimforge/rapier/blob/master/CHANGELOG.md) și [changelog rapier.js](https://github.com/dimforge/rapier.js/blob/master/CHANGELOG.md), citite pe 22 decembrie 2026.

- 0.36.0 (24 septembrie 2026) introduce soft-bodies cu plasticitate, rupere și tăiere, collidere deformabile și „soft frames”. Solverul FEM este marcat experimental.
- „Mass-splitting” și „cage skinning” nu apar în changelog; rămân neconfirmate.
- Changelog-ul rapier.js se oprește la 0.19.3 (noiembrie 2025) și nu menționează soft-bodies. Nu am găsit dovada că pot fi folosite din JavaScript; ar putea fi nevoie de un build WASM propriu.

| Criteriu | Jolt hibrid (ales) | Rapier 0.36+ soft-body |
| --- | --- | --- |
| Mărime pe disc | `core.mjs` 3,16 MB, deja încărcat | `rapier.mjs` existent are 4,34 MB; versiunea nouă nu este măsurată |
| Vehicul, oraș, trafic | funcționale și testate | de rescris sau de sincronizat între două motoare |
| Deformare | plastică, pe mesh (`crumple.mjs`) | fizică, pe volum |
| Cost pe telefon | cunoscut | nemăsurat |

**Recomandare:** rămânem pe Jolt în Fazele 1–4. O ramură R&D se justifică doar după ce soft-bodies sunt confirmate în JavaScript, și începe cu un prototip izolat: o caroserie de 300–500 de noduri, un impact la 50 km/h, sub 3 ms pe pas pe un telefon mediu. Nu am rulat un benchmark Rapier; pragurile sunt propuneri, nu măsurători.
