# Datele încărcate la pornire

Toate fișierele de date trec prin `dist/loader.mjs`. Acesta verifică răspunsul serverului (codul de stare, tipul și conținutul) și spune ce fișier a lipsit și de ce.

## Obligatorii

Fără ele jocul nu poate porni. Dacă unul lipsește sau este corupt, jocul arată ecranul „Jocul nu a putut porni”. Ecranul are butonul **Încearcă din nou** și detaliile gata de copiat într-un raport de eroare.

| Fișier | Ce conține |
| --- | --- |
| `city.json` | centrul orașului: străzi, relief, clădiri |
| `ciocana.json` | sectorul Ciocana și străzile din afara centrului |
| `relief.bin` | relieful în afara centrului |
| `bridges.json` | podurile |
| `fares.json` | destinațiile curselor |
| `rules.json` | regulile de circulație și semafoarele |
| `blocks0.json` … `blocks3.json` | clădirile, pe bucăți |
| `prius/chef.json`, `prius/chef.bin` | modelul taxiului |

## Opționale

Fără ele jocul pornește, dar o parte din joc lipsește. În consolă apare o avertizare `Date opționale indisponibile`.

| Fișier | Ce se pierde |
| --- | --- |
| `transit.json` | autobuzele și troleibuzele |
| `dispatch.json` | comenzile primite de la dispecerat (butonul arată „Comenzile nu sunt disponibile acum”) |
| `fleet.bin` | culorile și firmele mașinilor din trafic |
| `models/trevor_gta_5.glb` | personajul Trevor (în locul lui apare silueta desenată în cod) |
| `audio/index.json`, `textures/index.json` | listele de sunete și texturi reale adăugate de tine; goale, jocul le calculează |

## Reguli

- Un fișier nou de date se încarcă tot prin `required(...)` sau `optional(...)` din `loader.mjs`, nu prin `fetch` direct.
- Un fișier opțional are nevoie de o valoare de rezervă cu care jocul chiar funcționează. Verifică asta în browser cu fișierul lipsă.
- `npm run test:boot` simulează un fișier lipsă (`rules.json`), unul corupt (`ciocana.json`) și unul opțional lipsă (`dispatch.json`).
