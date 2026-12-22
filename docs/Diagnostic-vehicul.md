# Diagnosticul vehiculului

Se deschide din poligon, butonul **Diagnostic**. Este oprit implicit, se încarcă la cerere (`dev-panel.mjs`) și se retrage la ieșirea din poligon. Rezultate: [Raport-Build-112.md](Raport-Build-112.md), [Raport-Build-111.md](Raport-Build-111.md) și [Raport-Build-110.md](Raport-Build-110.md).

## Module

| Fișier | Rol |
| --- | --- |
| `telemetry.mjs` | 146 de canale pe pas de fizică, buffer circular prealocat, JSON și CSV, comparație |
| `aids.mjs` | registrul sistemelor electronice, observatorul VSC/TRC (nu acționează), martorul de alunecare |
| `test-track.mjs` | pista izolată și cele 32 de scenarii, nota experimentală de confort |
| `calibration.mjs` | parametri, variantele A/B/C/D, note, regresie, baleiere, sensibilitate, test orb |
| `audio-lab.mjs` | varianta A/B, solo/mute, randare offline, măsurarea pulsului, WAV |
| `lab-notes.mjs` | observațiile jucătorului, legate de configurația condusă |
| `dev-panel.mjs`, `dev-panel.css` | cele două panouri |

## Reguli

- Fiecare canal are grup, sursă și unitate în `CHANNELS`. Un senzor care nu există nu primește canal.
- `car.onStep(fn)` are un singur proprietar. Panoul împarte apelul între cele două înregistrări.
- `car.tune(setup)` schimbă doar mașina de probă; `car.tune(null)` readuce valorile fabricii. Urmează mereu `car.reset()`.
- `car.setAid(id,on)` există numai pentru diagnostic: `abs`, `vsc`, `trc`, `assist`.
- Valoarea barelor stabilizatoare nu este în N/m: efectul depinde de amortizare și de pasul de 60 Hz.
- O variantă nouă se compară cu `docs/diagnostic/referinta-109.json`. Referința nu se rescrie ca să treacă un test.

## Din terminal

```powershell
node scripts/diagnostics.mjs
node scripts/diagnostics.mjs --config B
node scripts/diagnostics.mjs --test 50-0 --mode balanced
node scripts/diagnostics.mjs --fps
```

Un scenariu nou se adaugă în `TESTS`: `keys(t,q,z0,p)` spune ce se apasă, `read(r)` întoarce valorile. Un eveniment care nu s-a produs întoarce `null`, nu o cifră inventată.
