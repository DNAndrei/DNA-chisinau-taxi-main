# Chișinău Taxi · Audit inițial al reliefului v63

17 decembrie 2026 · [Etapa 0](https://github.com/lu4sh1i/chisinau-taxi/issues/24) · [Plan](https://github.com/lu4sh1i/chisinau-taxi/issues/22)

## Prioritatea de intervenție

**Breteaua 7164, zona Grigore Vieru – Renașterii Naționale – Albișoara.** Pe axul drumului, taxiul a înaintat până la 43,32 m din 63,08 m, cu o abatere laterală maximă de 20,1 cm. La final avea 7,09% avarii și 0,15 m/s. S-a înregistrat contact cu un corp de pod sau rampă. În ambele probe laterale viteza finală a rămas sub 0,03 m/s. Punct de control pe ax la X 1053,01 și Z −1012,07.

**Breteaua 7171.** La decalajul −1,30 m taxiul a rămas aproape imobil după 44,39 m. La +1,30 m a terminat fără avarii. Pe ax a ieșit din toleranța de urmărire a traseului. Verificați în special marginea din stânga sensului de mers. Ambele bretele țin de lotul B, issue #25.

**Alte verificări.** Șoseaua Muncești, way 5679, are 15 semnale P1, dar în cele două probe locale de pe segmentul 42086 taxiul a trecut fără avarii. Pe Drumul de acces Pruncu, way 9032, modelul albiei indică un gol potențial de 1,92 m. În proba din repaus toate roțile au pierdut simultan sprijinul în 57 din 180 de cadre. Este nevoie de verificarea traversării și a nivelului apei.

## Inventar și rezultate

- 62.774 segmente încărcate, inclusiv 127 cu acces restricționat. 427.615 poziții longitudinale evaluate, inclusiv capete comune.
- [Profiluri](profiluri.csv) · 260 de înregistrări în fișierul de bază. Jocul dezactivează 3 profiluri plate și adaugă racordul Ismail 8084. Rezultă 258 de profiluri active, descompuse în 1.286 de segmente.
- Gruparea după noduri comune ridicate peste 3 cm și asocierea celor două sensuri de pe Ismail dau 108 grupuri provizorii, dintre care 56 conțin cel puțin un identificator OSM de pod. Grupurile includ și rampe. Inventarul fizic trebuie validat cu hărți sau imagini, mai ales la structuri paralele.
- [Semnale](semnale.csv) · 2.296 observații pe 2.155 segmente. 51 P1, 313 P2 și 1.932 P3. Observațiile se pot referi la același defect. Nu sunt 2.296 de erori confirmate.
- 676 segmente cu abateri Jolt peste 5 cm, 1.488 cu pantă absolută peste 12%, 131 cu schimbări de pantă peste 4 puncte procentuale și un posibil gol în dreptul apei pe un drum fără profil.
- La nodurile cu coordonate identice nu am găsit diferențe nominale între capete peste 3 cm. Nu am identificat capete izolate cu același nume la sub 6 m unde cel puțin unul are profil. Aceste verificări nu exclud trepte laterale, drumuri omise din date sau probleme între niveluri.

## Reproducere și limite

Baza este versiunea 63, commit 3ef61842a3ba9ba79d26fe606acda8e43a82ea5d. Identificatorii de segment și way sunt locali acestei versiuni. Pozițiile sunt în metri, X spre est, Z spre sud. Azimutul este măsurat în sens orar de la nord.

1. Filtrați după prioritate și stradă. La coordonatele indicate, verificați cu X-ray suprafața de sprijin și ultimul contact. Pentru pante, comparați cu profilul real al străzii înainte de netezire.
2. [Probe drepte](probe.csv) · porniți la punctul indicat sau cu 9 m înainte la 8 m/s. Accelerați drept 3 secunde la 60 de pași/s. Rezultatul poate reflecta și o ieșire din curbă.
3. [Probe în curbă](bretele.csv) · porniți la 2 m de la începutul traseului, cu 6 m/s, pe ax și la ±1,3 m. Urmăriți punctul aflat la 5 m înainte, cu accelerație sub 6 m/s. Opriți la 10 s, la mai puțin de 2 m de final sau la abatere peste 3,1 m. Teste fără trafic, în Jolt Arcade.
4. [Camere și timpi](camere.csv) · 10 poziții, cameră de urmărire, Chromium 390 × 700 cu randare software. Prima valoare și următoarele 6 măsoară apelul de cadru, nu intervalul real între cadre pe telefon. Capturile normale și X-ray sunt în arhiva de lucru, cu ID numeric și sufix x. Testul de 3 minute pe dispozitiv fizic rămâne pentru #31.

Pe profile, pasul longitudinal este de maximum 1,5 m. Trei raze Jolt pe secțiune, la ax și la ±25% din lățimea drumului, au fost lansate de la 1 m deasupra cotei nominale, în jos pe 7 m. Valoarea pozitivă indică o suprafață mai sus decât referința. O rază poate întâlni un obstacol ori o suprafață vecină. În afara profilelor, pasul este de maximum 5 m și se compară terenul analitic cu drumul, fără verificarea tuturor triunghiurilor Jolt. Referința vizuală folosește formulele de cotă ale jocului și nu măsoară direct pixelii sau triunghiurile interpolate între secțiuni.

Păstrăm extrema pe tip și segment. P1 include abateri de minimum 25 cm și posibile traversări fără sprijin. P2 include abateri de minimum 10 cm sau pante peste 20%. Restul semnalelor sunt P3. O pantă mare poate fi reală. Toate cele 9 suite Node au trecut, inclusiv Ismail. Cazurile descoperite trebuie adăugate ca regresii înaintea corecțiilor.
