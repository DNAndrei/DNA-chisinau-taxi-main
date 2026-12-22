# Chișinău Taxi · Plan pentru relieful întregului oraș

[Urmărește progresul și testele fiecărei etape](https://github.com/lu4sh1i/chisinau-taxi/issues/22)

**17 decembrie 2026 · Bază verificată în versiunea 63 · Document de lucru**

## Rezultatul urmărit

Taxiurile, traficul, troleibuzele și pietonii trebuie să urmeze suprafața pe care o vedem. La traversarea unui pod, roțile trebuie să rămână pe carosabil, iar dedesubt să poți circula fără obstacole invizibile. Dealurile caracteristice fiecărui sector trebuie păstrate. La îmbinarea a două zone, mașina trebuie să poată continua fără salturi, chiar dacă datele provin din surse diferite.

**Prima decizie** este să folosim Ismail ca probă completă, de la viaduct la podul peste Bîc. În paralel pregătim verificarea automată a întregii hărți. Extinderea începe după ce proba trece în ambele sensuri, inclusiv transversal și la intrările laterale.

## 1. De unde pornim

| Ce am verificat | Ce înseamnă pentru proiect |
|---|---|
| Grila exterioară din `dist/relief.bin` are 1.043 × 952 puncte la 20 m | Dreptunghiul de 20,84 × 19,02 km include zone periferice. Nu reprezintă suprafața administrativă a orașului. |
| Centrul are o grilă separată de 201 × 201 puncte la 10 m | Verificăm și banda de tranziție între grile, la 890–980 m pe axa dominantă față de originea jocului. |
| `dist/bridges.json` conține 260 de profiluri, dintre care 71 au identificator OSM de pod | Grupăm segmentele pe structuri reale. Un pasaj poate include mai multe segmente, rampe și sensuri. |
| Relieful de bază provine din Copernicus GLO-30 | Interpolarea la 20 sau 10 m nu adaugă măsurători. Podurile și malurile necesită verificări locale. |
| Avem 14 eșantioane oficiale din DTM 2020 Centru, în zona Ismail | Cotele de 37,32–41,21 m descriu modelul terenului. Nu le aplicăm automat asfaltului, apei sau fundului râului. |

În versiunea 62, ordinea greșită a segmentelor de pe Ismail a generat triunghiuri de coliziune peste sensul opus. Versiunea 63 a corectat blocajul reprodus. Rămâne de verificat forma întregii treceri și racordarea dintre sensuri. Contactul tuturor roților cu drumul nu dovedește singur că șasiul este liber.

## 2. Etape și livrabile

| Etapă | Lucrări și rezultat verificabil | Condiție de trecere |
|---|---|---|
| 0 · Referință | Salvăm trasee, poziții de cameră, capturi și timpi de cadru din v63. Generăm un inventar cu harta pantelor, îmbinărilor, obstacolelor și traversărilor. | Fiecare anomalie are coordonate, sens, severitate și o probă repetabilă. |
| 1 · Date | Cerem sau obținem exportul oficial pentru aria jocului, cu metadate. Comparăm sursele în puncte stabile. Pregătim un fișier cu sursa și încrederea pentru fiecare zonă. | Putem reconstrui datele local. Zonele fără acoperire păstrează baza actuală. |
| 2 · Ismail | Construim două structuri distincte, refacem racordurile și verificăm trecerea dintre sensuri. Publicăm întâi o versiune de test. | Toate probele din secțiunea 4 trec și avem comparații din aceleași camere. |
| 3 · Rețea | Aplicăm metoda la poduri și apoi la străzi, intersecții și maluri, pe loturile din secțiunea 5. | Nicio anomalie blocantă pe lot sau la granița cu zonele vecine. |
| 4 · Integrare | Realiniem clădirile, vegetația, apa, iluminatul, transportul și navigația. Testăm pe mobil și desktop. | Sunt îndeplinite criteriile din secțiunea 6. |
| 5 · Lansare | Livrăm separat fiecare lot validat, cu jurnal de modificări, rezultate și versiune anterioară recuperabilă. | Verificăm din nou traseele după publicare și păstrăm audiența site-ului. |

## 3. Cum construim relieful

### Date și precizie

1. Verificăm pentru DTM 2020 Centru acoperirea efectivă, pasul grilei, sistemul de coordonate, referința verticală, valorile lipsă și dreptul de redistribuire a datelor derivate. Precizia declarată de 0,5 m pentru anumite zone nu este pasul grilei.
2. Serviciul WMS a furnizat valori punctuale prin GetFeatureInfo. La verificare, WCS era dezactivat. Pentru oraș folosim un export oficial sau un serviciu de descărcare autorizat. Evităm milioane de interogări punctuale. Jocul va funcționa fără acces la geoportal.
3. Dacă exportul întârzie, continuăm auditul, corectarea coliziunilor și ajustarea locală a podurilor pe baza existentă. Marcăm explicit cotele estimate. Datele mai precise pot înlocui ulterior terenul fără să refacă rețeaua rutieră.
4. Comparăm minimum 30 de puncte stabile pe sector, pe suprafețe deschise, departe de poduri, acoperișuri și copaci. Raportăm diferența mediană și percentila 95. Investigăm abaterile sistematice înainte de combinare. O diferență între două modele nu demonstrează singură eroarea unuia.
5. Prelucrăm sursele în coordonate metrice și păstrăm conversia la axele actuale ale jocului. Verificăm alinierea la intersecții cunoscute înainte de a deplasa obiecte. Păstrăm identificatorii de drum folosiți de GPS și troleibuze.

### Geometria drumurilor

- **Terenul** descrie dealurile, văile și malurile. Filtrăm vârfurile izolate, păstrând pantele lungi. La limitele dintre zone folosim aceleași puncte pe marginea comună.
- **Carosabilul** primește o linie de referință cu cote și secțiuni transversale. Eșantionăm la 1–2 m în racorduri și curbe, mai rar pe porțiunile uniforme. Aceasta este densitatea geometriei generate.
- **Intersecțiile la nivel** au o suprafață comună. La pasaje, fiecare nivel are traseu și suprafață proprii. Poziția anterioară și traseul de acces decid pe ce nivel circulă mașina.
- **Podurile** folosesc cote comune între sensuri acolo unde observațiile confirmă aceeași platformă. Modelăm separat structurile independente. Îmbinăm segmentele după capete și direcție, indiferent de ordinea din fișier.
- **Apa** are suprafață și albie separate. Verificăm cote pe ambele maluri și profilul longitudinal. Nu coborâm artificial tot coridorul pentru a masca o eroare de pod.
- **Asfaltul și Jolt** pornesc din aceleași secțiuni. Marcajele, umbrele, poziția roților și deplasarea celorlalte vehicule folosesc nivelul corect. Pe un drum liber, X-ray trebuie să permită identificarea distinctă a sprijinului roților și a contactului șasiului.

## 4. Proba obligatorie pe Ismail

**Viaductul peste Albișoara și calea ferată** se verifică separat de **podul peste Bîc de la Calea Moșilor**. Caietul de sarcini al viaductului indică 279,8 m lungime și 16 m lățime carosabilă inclusiv benzile de siguranță. Aceste dimensiuni nu se transferă podului scurt.

Pentru podul scurt folosim cele patru fotografii furnizate, punctele DTM și cotele de racord ale străzilor. Construim un profil continuu, cu o pantă estimată până la obținerea secțiunilor topografice. Verificăm poziția trotuarelor, parapetele albe, vegetația de pe maluri și ramificația Calea Moșilor.

| Probă | Execuție | Rezultat cerut |
|---|---|---|
| Blocaj v61 | X 2188,02, Z 175,65, orientare 48,4° | Suprafață continuă, fără gol la intrare. |
| Blocaj v62 | X 2244,76, Z 156,55, orientare 257,2° | Din repaus, peste 10 m în 3 s cu accelerație completă, fără contact fals al șasiului. |
| Traversări | Toate cele patru benzi, la 20, 40 și 60 km/h, fără trafic în prima rundă | 12 traversări fără blocare sau avarii. Repetăm cu trafic și troleibuze. |
| Racorduri și mediană | Schimbări de bandă, intrări laterale, opriri pe rosturi, mers înapoi și treceri transversale unde geometria permite | Nicio roată prinsă între suprafețe, nicio suprapunere invizibilă între sensuri. |
| Sub viaduct | Traversare pe Albișoara și verificarea căii ferate, a pilonilor și a umbrelor | Coliziunile și umbrele rămân la nivelul corect. |
| Încărcare | Sosire din ambele direcții, teleportare, reset, plecare și revenire | Aceeași geometrie și aceleași coliziuni după fiecare reîncărcare. |

Păstrăm probele cu toate drumurile apropiate încărcate simultan, în ordinea reală din fișier. Comparăm capturi normale și X-ray de la volan, din spate și din lateral.

## 5. Ordinea de extindere

| Lot | Zone | Ce urmărim în primul rând |
|---|---|---|
| A | Ismail, Bîc, Calea Moșilor, Calea Basarabiei | Proba completă și metoda de modelare. |
| B | Mihai Viteazul, Renașterii Naționale, Albișoara, legături spre Sculeni și Poșta Veche | Îmbinări între poduri și rampe, străzi dedesubt, ziduri invizibile. |
| C | Centru și Buiucani, inclusiv Valea Morilor | Tranziția grilelor, lacul, pantele străzilor, pasajul Pușkin și reperele centrale. |
| D | Rîșcani și Ciocana, pădurea dintre sectoare, Igor Vieru | Văi, ravene, serpentine, acces la blocuri și continuitatea traseului din Centru. |
| E | Telecentru, Miorița, Șoseaua Hâncești și Durlești | Urcări lungi, curbe, rampe și intersecții în pantă. |
| F | Botanica, Dacia, Șoseaua Muncești, aeroport | Traversări la niveluri diferite, pante la viteză și drumurile de acces. |
| G | Restul hărții, periferii, centură și toate limitele loturilor | Verificare automată a tuturor segmentelor rămase și inspecția manuală a excepțiilor. |

Un blocaj reproductibil primește prioritate indiferent de lot. Pentru fiecare zonă păstrăm un traseu de referință de minimum 2 km, cu urcare, coborâre și o intersecție. Pentru loturile mici, traseul include și accesul din zona vecină.

## 6. Criterii de acceptare propuse

Aceste praguri sunt ținte pentru joc. Vor fi validate în pilot, fără a le prezenta drept măsurători topografice.

- **Acoperire.** Verificăm automat toate drumurile circulabile și toate cele 260 de profiluri existente. Grupăm anomaliile după amplasament și cauză. Orice segment omis trebuie justificat.
- **Continuitate.** Semnalăm trepte de peste 3 cm între margini care trebuie să coincidă și diferențe de peste 5 cm între asfalt și suprafața Jolt. Excludem bordurile și denivelările intenționate. Inspectăm pantele peste 12% și variațiile de peste 4 puncte procentuale în 5 m înainte de orice netezire.
- **Condus.** Zero blocaje, căderi prin asfalt sau avarii false pe traseele curate. Testăm plecarea din pantă, frânarea, marșarierul și oprirea la bordură. Păstrăm diferențele de comportament dintre urcare și coborâre.
- **Regresii.** Rulăm cele nouă suite existente și probele noi. Verificăm cursele, GPS-ul, teleportarea, pietonii, farurile, umbrele, apa, coliziunile, troleibuzele cu interior explorabil și poligonul.
- **Performanță.** Păstrăm grila de bază și încărcăm detaliul doar în apropiere. La 5 m, întregul dreptunghi ar necesita aproximativ 30,3 MiB doar pentru cote la 16 biți, față de 1,9 MiB acum. Testăm aceeași rută timp de 3 minute pe aceleași dispozitive, la același nivel grafic, înainte și după. Țintim minimum 30 FPS pe telefonul de referință și o degradare sub 10% a timpului de cadru la percentila 95. Raportăm separat rezultatele simulate și cele pe telefon fizic.
- **Revenire.** Păstrăm versiunea 63 ca reper inițial și ultima versiune stabilă pentru fiecare lot. Dacă apare o regresie blocantă, revenim la lotul stabil și adăugăm coordonatele ca test permanent.

## 7. Ce primești după fiecare lot

1. Hartă cu zonele analizate, corectate și rămase incerte.
2. Comparație înainte și după, din aceleași poziții, cu profilul drumului și diferențele măsurate.
3. Rezultatele traversărilor, timpii de cadru, dispozitivele folosite și problemele deschise.
4. Legături către versiunea de test și modificările din GitHub, apoi către versiunea publicată după verificare.

**Primul rezultat de urmărit** este un raport pentru Ismail care compară pe aceeași distanță terenul, cele două sensuri, suprafața vizibilă și contactele Jolt. Acesta va arăta unde avem nevoie de o măsurătoare suplimentară și unde este suficientă corectarea geometriei.

## Surse și repere

- [Codul jocului, versiunea 63](https://github.com/lu4sh1i/chisinau-taxi/tree/3ef61842a3ba9ba79d26fe606acda8e43a82ea5d) · MAP.md, dist/game.js, dist/ismail.mjs, dist/bridges.json, dist/jolt/city.mjs și testele de condus.
- [AGCC · Ortoimagini și modelul terenului pentru zona centrală](https://agcc.gov.md/content/ortoimaginile-2020-pentru-zona-central%C4%83-republicii-moldova-au-devenit-accesibile-pentru).
- [Geoportal · catalogul WMS](https://geodata.gov.md/geoserver/ows?service=WMS&version=1.3.0&request=GetCapabilities) · stratul DTM:DTM_2020_centru. Eșantioane locale din Ismail-DTM-2020.csv, extrase la 17 decembrie 2026.
- [Caiet de sarcini pentru viaductul Ismail](https://storage.mtender.gov.md/get/41ff34e4-6211-46ed-b985-74723a53cdd8).
