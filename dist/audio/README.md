# Sunete reale, opționale

Jocul merge fără niciun fișier aici: toate sunetele au o variantă calculată în cod. Dacă vrei înregistrări reale:

1. Descarcă fișiere cu licență **CC0** (de exemplu de pe freesound.org, filtrul de licență „Creative Commons 0”).
2. Salvează-le în acest folder cu numele de mai jos, ca `.ogg` sau `.wav`.
3. Scrie numele în `index.json`, de exemplu `{"files":["ice-idle.ogg","tire-squeal.ogg"]}`.

Pasul 3 e necesar: jocul cere doar fișierele din listă, ca să nu apară erori în consolă pentru cele lipsă.
Poți adăuga oricâte dintre ele, în orice ordine. Pentru cele nelistate rămâne sunetul calculat.

| Nume | Ce conține | Cum trebuie să fie |
| --- | --- | --- |
| `ice-idle` | motor 1.8 pe benzină la ralanti, ~1000 rpm | buclă de 2–6 s, turație constantă |
| `ice-mid` | același motor la ~2400 rpm | buclă, turație constantă |
| `ice-high` | același motor la ~4200 rpm | buclă, turație constantă |
| `ev-mg2` | țiuit de motor electric la ~36 km/h | buclă, fără zgomot de drum |
| `vpns` | avertizarea pentru pietoni la ~15 km/h | buclă |
| `tire-roll` | anvelope pe asfalt uscat la ~50 km/h | buclă, fără motor |
| `tire-squeal` | scârțâit de cauciuc pe asfalt | buclă de 1–3 s, intensitate constantă |
| `reverse-beep` | bipul de marșarier din habitaclu | un singur ciclu: bip și pauză |

Buclele trebuie tăiate la trecerea prin zero, altfel se aude un clic la fiecare reluare.
Pentru motor sunt necesare toate trei fișierele `ice-…`; altfel rămâne motorul calculat.
Safari mai vechi nu citește `.ogg`; pentru iPhone folosește `.wav`.
