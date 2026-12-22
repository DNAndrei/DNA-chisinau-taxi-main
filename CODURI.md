# Chișinău Taxi · Coduri de joc și diagnosticare

În versiunea publicată, **`xray` este disponibil cu motorul Jolt**. Celelalte coduri din document sunt propuneri. Unele ar oferi acces rapid la funcții existente, cum ar fi coborârea din taxi.

## Cum folosești consola

Pe desktop, apasă `\`, scrie codul și apasă Enter. Esc închide consola fără să execute comanda. Pe mobil, deschide **Pauză → Setări → Consolă de coduri**. Consola afișează doar o notă scurtă: scrie `help` pentru lista codurilor disponibile (`bug`, `xray`, `help`). Butonul **Raportează o eroare** din consolă face același lucru ca să scrii `bug`.

Pentru a verifica o coliziune, deschide [podul Mihai Viteazul](https://chisinau-taxi.openghat8.chatgpt.site/#pod-mihai), activează `xray` și condu până la locul suspect. La impact, urmărește tipul obiectului și identificatorul afișat. Repetă comanda sau apasă indicatorul X-RAY pentru dezactivare.

## 1. Distracție și fizică

| Cod propus | Efect |
| --- | --- |
| `racheta` | Crește puternic accelerația și viteza maximă cât timp modul este activ. |
| `gheata` | Reduce aderența pe toate drumurile. |
| `luna` | Simulează gravitația lunară. |
| `tanc` | Mărește masa și rezistența taxiului la impact. |
| `drift` | Activează un profil de condus pentru derapaje controlate. |
| `jump` | Permite mașinii să sară la apăsarea tastei J. |
| `nitro` | Oferă un impuls temporar de accelerație pe Shift. La dezactivare, Shift revine la funcția obișnuită. |
| `slowmo` | Rulează simularea la 25% din viteza normală. |
| `haos` | Face traficul mai agresiv și imprevizibil. |
| `repara` | Repară instantaneu mașina fără să reseteze scena. |
| `fantoma` | Permite trecerea prin obstacole și trafic, păstrând contactul cu drumul și podurile. |
| `invers` | Inversează comenzile de direcție. |

## 2. Cu specific moldovenesc

| Cod propus | Efect |
| --- | --- |
| `ora17` | Creează ambuteiaje de oră de vârf. |
| `duminica` | Lasă străzile aproape pustii. |
| `primaninsoare` | Pornește ninsoarea și reduce aderența. |
| `moldova90` | Populează traficul exclusiv cu mașini vechi. |
| `nunta` | Un convoi de mașini urmează taxiul și claxonează. |
| `rutiera` | Treci la volanul unui microbuz de rută. |
| `troleibuz` | Preiei controlul unui troleibuz. |
| `presedinte` | Conduci într-o coloană oficială cu escortă. |
| `milionar` | Primești 1.000.000 MDL în sesiunea de joc. |
| `acasa` | Te teleportezi pe strada Igor Vieru, în Ciocana. |

## 3. Explorare și cinematografie

| Cod propus | Efect |
| --- | --- |
| `drone` | Controlezi liber camera deasupra orașului. |
| `walk` | Cobori din taxi pentru a explora pe jos. |
| `cockpit` | Vezi drumul din locul șoferului. |
| `cinema` | Ascunde interfața pentru filmare. |
| `foto` | Îngheață scena și lasă camera liberă pentru fotografii. |
| `replay` | Redă ultimele 30 de secunde de condus din unghiuri diferite. |
| `sunset` | Menține lumina de apus. |
| `furtuna` | Pornește ploaia torențială și fulgerele. |
| `blackout` | Stinge luminile orașului. |
| `timelapse` | Accelerează ciclul zi-noapte. |

## 4. Diagnosticare și dezvoltare

Valorile din exemple sunt orientative. Limitele pentru trafic și pietoni trebuie stabilite prin teste pe mobil.

| Cod | Efect | Stare |
| --- | --- | --- |
| `xray` | Arată formele de coliziune Jolt, sprijinul roților și obiectul atins. | Disponibil · [#6](https://github.com/lu4sh1i/chisinau-taxi/issues/6) |
| `xray` pentru pietoni | Extinde aceeași comandă cu zonele de evitare și de impact ale pietonilor și pasagerilor. | Propus · [#9](https://github.com/lu4sh1i/chisinau-taxi/issues/9) |
| `fps` | Afișează cadrele pe secundă, timpul de randare, triunghiurile și apelurile de desenare. | Propus |
| `coords` | Afișează coordonatele GPS, altitudinea și orientarea taxiului. | Propus |
| `roads` | Arată rețeaua rutieră și sensurile de circulație. | Propus |
| `suspension` | Arată cursa suspensiei și contactul fiecărei roți cu suprafața de rulare. | Propus |
| `damage` | Afișează avariile pe componente. | Propus |
| `traffic 50` | Setează numărul de mașini din trafic. | Propus |
| `peds 100` | Setează numărul de pietoni. | Propus |
| `gravity 0.5` | Reduce gravitația la jumătate. | Propus |
| `spawn bmw` | Generează în apropiere modelul ales din trafic și oferă posibilitatea de a-l conduce. | Propus |
| `freeze` | Oprește traficul și pietonii, lăsând taxiul sub controlul jucătorului. | Propus |
| `bug` | Pregătește o captură, coordonatele și starea fizicii pentru raportarea unei probleme. Jucătorul decide dacă trimite raportul. Poate fi pornit și din butonul **Raportează o eroare** al consolei. | Disponibil |
| `help` | Listează comenzile disponibile în versiunea curentă și exemplele de utilizare. | Disponibil |
| `normal` | Oprește efectele active și restabilește setările anterioare. | Propus |

## Ordinea propusă pentru implementare

1. **`help` și completare automată.** La tastare, consola sugerează comenzile disponibile și argumentele acceptate.
2. **`bug`.** Pentru un caz precum [podul Mihai Viteazul, #5](https://github.com/lu4sh1i/chisinau-taxi/issues/5), raportul ar include și identificatorul ultimului obiect atins în X-ray, viteza și direcția de mers.
3. **`drone`.** Permite inspecția unui pasaj atât de sus, cât și de sub pod.
4. **`replay`.** Păstrează ultimele 30 de secunde pentru a revedea un incident din alt unghi.
5. **`slowmo`.** Ajută la observarea momentului în care roțile pierd contactul sau caroseria atinge un obstacol.
6. **`spawn`.** Permite alegerea și conducerea mașinilor din trafic.
7. **`racheta`, `luna` și `tanc`.** Primele trei moduri de distracție pentru poligon și oraș.

## Reguli propuse pentru carieră și clasamente

- Comenzile de vizualizare și diagnosticare care nu schimbă simularea rămân disponibile fără penalizări.
- Dacă un cod oferă avantaje, afișăm o avertizare înainte de activare. Suspendăm salvarea progresului economic și înscrierea rezultatelor în clasamente pentru cursa afectată.
- `normal` oprește efectele active. Banii generați prin coduri rămân în sesiunea de test, iar cursa afectată nu devine eligibilă retroactiv.
- Pe mobil, fiecare mod care ascunde interfața trebuie să ofere o cale de ieșire accesibilă fără tastatură.
