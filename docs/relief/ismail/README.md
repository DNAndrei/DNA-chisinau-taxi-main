# Ismail · pilot de circulație v64

[Issue #26](https://github.com/lu4sh1i/chisinau-taxi/issues/26) · [Plan](../../Plan-relief-Chisinau-Taxi.md) · [Reper v63](../v63/README.md)

## Reproducere și corecții

În v63, pe banda interioară spre centru la 60 km/h, taxiul a pierdut sprijinul tuturor roților în 8 cadre din traversare la 60 Hz. La X 2241, Z 163,25, profilul dinspre Calea Moșilor dădea 41,01 m, iar cel opus 42,35 m la aceeași poziție. Interpolarea celor două cote până la aceeași valoare a lăsat un gol la proba Jolt de la X 2214. Acum ambele sensuri peste Bîc împart aceleași triunghiuri la mediană.

- La intrarea dinspre centru am eliminat două suprafețe de coliziune suprapuse terenului, 2689 și 2693. La resetarea în mers, viteza inițială urmărește panta dintre axe pe drumurile cu pantă sub 20%. Această corecție a pornirii se aplică în toată simularea Jolt.
- Viaductul peste Albișoara și calea ferată include rampele 161 și 162 și deschiderea 4027. Secțiunile sunt la cel mult 1,5 m. Terenul de sub pasaj rămâne separat.
- Podul peste Bîc are secțiuni din metru în metru între X 2140 și 2280, inclusiv racordurile. Calea Moșilor are propria suprafață cu aceeași funcție de înălțime la intersecție. Se păstrează numărul și ordinea segmentelor de transport.
- Cotele sunt estimări pentru joc. Înălțimea adăugată terenului ajunge la 8,6 m pe viaduct și 2,4 m peste Bîc. Am păstrat lățimile străzilor din hartă. Trebuie verificate separat lățimea cu benzile de siguranță, albia, vegetația și amplasarea exactă a parapetelor față de fotografiile de referință.

## Teste locale

```sh
node --test *.test.mjs
node ismail-pilot.test.mjs --report > /tmp/sectiuni.csv
node ismail-pilot.test.mjs --route > /tmp/traseu.csv
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Pornește [spre est](http://127.0.0.1:8000/#ismail-est), [spre centru](http://127.0.0.1:8000/#ismail-vest), [locul raportului v62](http://127.0.0.1:8000/#ismail-bic) sau [Albișoara](http://127.0.0.1:8000/#sub-ismail). Pentru coliziuni, deschide consola cu tasta backslash și introdu `xray`.

| Probă Jolt Arcade | Rezultat |
|---|---|
| Câte 4 benzi × 20, 40 și 60 km/h pe fiecare structură | 24/24 fără trafic, 24/24 cu mașină și troleibuz din sens opus, fără blocaje sau avarii |
| Raport v61, X 2188,02, Z 175,65, 48,4° | Toate roțile sprijinite după stabilizare |
| Raport v62, X 2244,76, Z 156,55, 257,2° | 12,46 m în 3 s din repaus, fără contact al șasiului cu podul |
| Racorduri | Schimbări de bandă, treceri transversale la X 2214, 2241 și 2250, marșarier, repornire, Calea Moșilor, ambele sensuri pe Albișoara |
| [Traseu](traseu.csv) | 4 traversări între X 1694 și 2298 prin Calea Basarabiei, 2.484,74 m cumulat, cu resetare la fiecare capăt |
| [Secțiuni transversale](sectiuni.csv) | 3.220 de raze verticale pe suprafețele Jolt. Abatere maximă 1,62 cm față de asfaltul nominal, inclusiv diferența intenționată de 1 cm dintre suprafețe |

Testele Node încarcă profilurile vecine în ordinea hărții. Ele izolează drumul de obiectele decorului și de apă. Razele măsoară triunghiurile de coliziune față de formula asfaltului, fără măsurarea pixelilor. Proba cu trafic controlat folosește corpuri Jolt pe trasee prestabilite.

## Verificare în joc

[Rezultatele celor 48 de traversări în Chromium](chromium.csv) includ 24 fără trafic și 24 cu traficul jocului, cu până la 14 vehicule simultan, dintre care până la 3 troleibuze. Șoferul automat a urmărit centrul benzii la 60 de pași pe secundă. În prima rundă cu trafic, menținerea vitezei fără a ține cont de vehiculele din față a dus la avarii în 5 probe. Am introdus frânarea la apropiere în șoferul de test. Vitezele din tabel sunt ținte, iar opririle în coloană sunt permise.

La ultima rulare toate probele au ajuns la capăt fără avarii. Abaterea laterală maximă a fost de 1,164 m. Contorul de pierdere simultană a sprijinului celor patru roți a rămas la zero după primele 21 de cadre rezervate stabilizării la pornire. Testul folosește fizica, obstacolele și traficul din joc, cu un șofer de test injectat local în modulul jocului din Chromium. Nu măsoară performanța de randare.

## Comparație vizuală la X 2244,76 și Z 156,55

Chromium WebGL cu randare software, ecran mobil simulat 390 × 700. Pozițiile camerelor sunt fixe în coordonate globale. Traficul poate varia. Verificarea pe telefon fizic și în versiunea publicată rămâne deschisă.

| Cameră | v63 | v64 |
|---|---|---|
| Din spate | [Normal](63-spate.jpg) · [X-ray](63-spate-x.jpg) | [Normal](64-spate.jpg) · [X-ray](64-spate-x.jpg) |
| Lateral | [Normal](63-lateral.jpg) · [X-ray](63-lateral-x.jpg) | [Normal](64-lateral.jpg) · [X-ray](64-lateral-x.jpg) |
| De la volan | [Normal](63-volan.jpg) · [X-ray](63-volan-x.jpg) | [Normal](64-volan.jpg) · [X-ray](64-volan-x.jpg) |
