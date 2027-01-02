# Milchwerk

Erbe Omas Hofladen, sortiere mit Kuh Jacki und bring das Milchwerk zum Laufen!

## Spielen

**Im Browser:** https://eisregenbesen.github.io/milchwerk/

Auf dem Handy lässt sich das Spiel von dort aus wie eine App auf den Startbildschirm legen:

- **Android (Chrome):** Menü ⋮ › „App installieren“ (oder „Zum Startbildschirm hinzufügen“)
- **Android (Samsung Internet):** Menü ☰ › „Seite hinzufügen zu“ › „Startbildschirm“
- **iPhone und iPad (Safari):** Teilen-Knopf › „Zum Home-Bildschirm“

Danach startet Milchwerk vom eigenen Symbol aus, im Vollbild und auch ohne Internet. Neue Fassungen kommen von allein.

**Als Android-App:** [milchwerk.apk herunterladen](https://github.com/Eisregenbesen/milchwerk/releases/latest/download/milchwerk.apk)

Die Datei auf dem Handy öffnen und installieren. Beim ersten Mal fragt Android, ob der Browser Apps installieren darf: erlauben. Eine neue Fassung einfach drüber installieren, der Spielstand bleibt.

## Spielstand mitnehmen

Jede Fassung (Browser, App, alter Link) hat ihren eigenen Spielstand. Zum Umziehen im Spiel unter „Spielstände“ beim Spielstand auf „Sichern“ tippen, den Code kopieren und in der neuen Fassung unter „Zurückholen“ einfügen.

## Was hier liegt

Nur das fertige Spiel, nicht der Bauplan dahinter.

| Ordner | Inhalt |
|---|---|
| `docs/` | das Spiel für den Browser (GitHub Pages), mit Offline-Speicher und App-Symbol |
| `app/` | die Android-App: GitHub baut daraus bei jeder neuen Fassung `milchwerk.apk` (`.github/workflows/android.yml`) |
| `rueckmeldung-dienst/` | die Zwischenstelle, die Rückmeldungen aus dem Spiel nach Discord bringt |

Alles in diesem Repository erzeugt `tools/github.mjs` im App-Ordner des Projekts.
