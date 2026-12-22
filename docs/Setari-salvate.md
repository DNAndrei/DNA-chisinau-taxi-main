# Chișinău Taxi · Setări salvate în browser

Jocul păstrează câteva setări în `localStorage`. Citirea și scrierea trec prin `dist/settings.mjs` (setări) și `dist/economy.mjs` (scorul șoferului). Dacă spațiul de stocare este blocat (de exemplu în navigarea privată), jocul rulează cu valorile implicite și nu afișează erori.

| Cheie | Valori acceptate | Implicit | Unde se alege |
| --- | --- | --- | --- |
| `taxi.graphics` | `auto`, `eco`, `high` | `auto` | Pauză → Setări → Grafică |
| `taxi.hour` | `0` (zi), `1` (apus), `2` (noapte) | `0` | Butoanele pentru ora din zi. `#noapte` în adresă are prioritate la pornire |
| `taxi.handling` | `arcade`, `balanced`, `sim` | rămâne valoarea din pagină (`arcade`) | Pauză → Setări → Manevrabilitate |
| `taxi.hands` | `both`, `left`, `right` | `both` | Pauză → Setări → Comenzi pe mobil |
| `taxi.view` | `near`, `far`, `roof`, `hood` | `near` | Tasta C sau butonul de cameră de pe bord |
| `taxi.drive` | `eco`, `normal`, `pwr` | `normal` | Tasta N sau selectorul ECO / NORMAL / PWR de lângă POWER |
| `taxi.vpns` | `1`, `0` | `1` | Pauză → Setări → Avertizare pietoni VPNS |
| `taxi.reverseBeep` | `1`, `0` | `1` | Pauză → Setări → Bip marșarier în interior |
| `taxi.mute` | `1` (sunet oprit), `0` | `0` | Butonul de sunet |
| `taxi.chassis` | `A`, `B`, `C` (Build 111), `D` (Build 112) | `D` | Poligon → alegerea C / D / A / B |
| `taxi.assist` | `on`, `soft`, `off` | `on` | Pauză → Setări → Stabilitate și tracțiune, sau Poligon. Lucrează numai pe `D`; ABS nu depinde de ea |
| `taxi.speedView` | `off`, `natural`, `cinematic`, `intense`, `ultra` | `cinematic` | Pauză → Setări → Senzația de viteză |
| `taxi.speedOff` | listă JSON din `blur`, `fov`, `edge`, `lens`, `move` (efectele oprite) | `[]` | Pauză → Setări → Senzația de viteză |
| `taxi.lessMotion` | `1`, `0` | `0` | Pauză → Setări → Senzația de viteză |
| `taxi.labNotes` | listă JSON de observații, cel mult 60 | `[]` | Poligon → Diagnostic → Părerea ta |
| `taxi.driver` | `{"sum":număr,"count":număr întreg > 0}` | `{"sum":0,"count":0}` | Se actualizează la fiecare cursă evaluată |

## Reguli

- **Numele și formatul cheilor nu se schimbă.** Un jucător care revine trebuie să-și găsească setările. Un test (`settings.test.mjs`) verifică numele cheilor.
- O valoare lipsă sau invalidă este tratată ca lipsă și se folosește valoarea implicită. Jocul nu rescrie valoarea coruptă până când jucătorul schimbă setarea.
- O setare nouă se adaugă în `DEFINITIONS` din `dist/settings.mjs`, cu valoare implicită, validare și test. Nu citi `localStorage` direct din `game.js`.
- Dacă un format trebuie schimbat, adaugă o migrare care citește formatul vechi și păstrează cheia, apoi documentează schimbarea aici.
