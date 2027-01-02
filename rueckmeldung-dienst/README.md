# Rückmeldungen nach Discord

Im Spiel gibt es unter „Rückmeldung“ den Knopf „Abschicken“. Diese kleine Zwischenstelle nimmt die Meldung an und legt sie in einen Discord-Kanal. Sie läuft kostenlos bei Cloudflare (Workers, Tarif „Free“).

Nötig ist sie, weil das Spiel öffentlich ist: Stünde die Discord-Adresse (Webhook) im Spiel, könnte jeder sie auslesen und den Kanal vollschreiben. Hier liegt sie als Geheimnis `DISCORD_WEBHOOK` bei Cloudflare.

## Einrichten

1. **Discord:** Im eigenen Server einen privaten Kanal anlegen, etwa `rückmeldungen`. Am Kanal auf das Zahnrad, dann „Integrationen“, „Webhooks“, „Neuer Webhook“, „Webhook-URL kopieren“. Diese Adresse ist geheim wie ein Passwort.
2. **Cloudflare:** Diesen Link öffnen, anmelden oder ein kostenloses Konto anlegen und GitHub verbinden, wenn Cloudflare danach fragt:

   [![Bei Cloudflare einrichten](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Eisregenbesen/milchwerk/tree/main/rueckmeldung-dienst)

   Im Feld `DISCORD_WEBHOOK` die kopierte Adresse einfügen, den Rest so lassen und einrichten lassen. Das neue GitHub-Projekt am besten auf „privat“ stellen.
3. **Prüfen:** Die Adresse öffnen, die Cloudflare danach zeigt (`https://milchwerk-rueckmeldung.….workers.dev`). Dort steht „✅ Alles verbunden“.

Diese Adresse kommt ins Spiel (`RUECKMELDUNG_ZIEL` in `src/feedbackSend.ts` im Bauplan). Sie ist öffentlich sichtbar, der Name vor `.workers.dev` also am besten neutral. Ändern lässt er sich bei Cloudflare unter „Workers & Pages“, „Your subdomain“.

## Was ankommt und was nicht

- In Discord stehen: Art, Text, Spielversion, Ort im Spiel, Fortschritt, Gerät, Bildrate, Sprache und auf Wunsch der Spielstand als Datei.
- Die Zwischenstelle speichert nichts. Die IP-Adresse zählt nur für die Bremse gegen Spam und steht nicht in der Nachricht.
- Höchstens 5 Meldungen in der Minute je Absender und 20 für alle zusammen (je Cloudflare-Standort).
- Angenommen wird nur, was von der Webseite oder aus der App kommt. Das hält andere Webseiten ab, aber keinen, der es darauf anlegt. Kommt trotzdem Spam: den Webhook in Discord löschen, dann ist sofort Ruhe. Im Spiel bleiben Teilen und Kopieren.

Geprüft wird das mit `tests/rueckmeldungsdienst.mjs`.
