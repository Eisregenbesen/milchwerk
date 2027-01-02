#!/bin/bash
# Alle Prüfläufe nacheinander (rund 175, gut zwei Stunden), seit 0.28. Vorher bauen: npx tsc && SINGLE=1 npx vite build
# Aufruf: V=029 bash tests/alle.sh   Ausgaben nach /tmp/t/log<V>_<name>.txt, am Ende ALLDONE.
# Ein Lauf ist grün, wenn sein Log mit "exit 0" endet, kein NOT FOUND, PAGEERROR oder FEHLER enthält
# und (wo die Tests es ausgeben) "missing []" und "errors []" zeigt. Die Tests erwarten das Spiel unter
# /home/user/milchwerk (playwright-core und dist-single/index.html), sonst Pfade oben in den Tests oder URL= anpassen.
# Seit 0.41 beginnt das Spiel auf der Stadtkarte, sobald der Hofladen geschafft ist. Die älteren Tests laden es mit `?titel`
# (immer Titelbild, wie vorher), menue.mjs lädt es ohne und prüft den neuen Ablauf. Eine eigene URL= braucht das `?titel` selbst.
# Seit 0.59 in vier Blöcken: BLOCK=1 bis 4 führt nur diesen Block aus (ohne BLOCK alles). Zwei Blöcke dürfen gleichzeitig
# laufen (höchstens zwei Browser-Tests), z. B. erst 1 und 2, dann 3 und 4. Auswertung: bash tests/pruefe.sh <V>
# kartenbild.mjs braucht zusätzlich die Karte allein: npx vite build -c vite.town.config.ts
cd "$(dirname "$0")/.."
V=${V:-neu}
BLOCK=${BLOCK:-0}; CUR=1
mkdir -p /tmp/t
blk() { CUR=$1; }
run() { [ "$BLOCK" = 0 ] || [ "$BLOCK" = "$CUR" ] || return 0
  name=$1; shift; echo "== $name: $*" ; timeout ${TMO:-400} "$@" > /tmp/t/log${V}_$name.txt 2>&1; echo "exit $?" >> /tmp/t/log${V}_$name.txt; tail -3 /tmp/t/log${V}_$name.txt | cut -c1-200; }
blk 1
run bio_de node tests/stars.mjs port de bio
run bio_en node tests/stars.mjs land en bio
run bio_es node tests/stars.mjs port es bio
run bio_ru node tests/stars.mjs land ru bio
run stadt_de node tests/stars.mjs port de stadt
run stadt_en node tests/stars.mjs land en stadt
run stadt_es node tests/stars.mjs port es stadt
run stadt_ru node tests/stars.mjs land ru stadt
run dorf_en node tests/stars.mjs land en dorf
run dorf_ru node tests/stars.mjs port ru dorf
run dorf_es node tests/stars.mjs port es dorf
run dorf_de node tests/stars.mjs land de dorf
run neu_de node tests/stars.mjs port de neu
run neu_en node tests/stars.mjs land en neu
run leiter node tests/stars.mjs port es leiter
run fertig_de node tests/stars.mjs port de fertig
run fertig_ru node tests/stars.mjs land ru fertig
run karte node tests/stars.mjs port en karte
STADT=5000 run pleite node tests/stars.mjs port de pleite
run ende node tests/stars.mjs land es ende
run ende_ru node tests/stars.mjs port ru ende
run alt node tests/stars.mjs port de alt
for l in de en es ru; do run port_$l node tests/port.mjs $l; done
for l in de en es ru; do VW=1280 VH=720 TAG=L run land_$l node tests/port.mjs $l; done
for l in de en es ru; do run lang_$l node tests/lang.mjs $l; done
run rot node tests/rot.mjs
run rot2 node tests/rot2.mjs
START=tall run rot2t node tests/rot2.mjs
run rot3 node tests/rot3.mjs
run safe node tests/safe.mjs
run tut node tests/tut.mjs
run slots node tests/slots.mjs de
run meta node tests/meta.mjs
run xp2 node tests/xp2.mjs
run sort_p node tests/sort.mjs port de full hof 12
run sort_l node tests/sort.mjs land en mix markt 9
run sort_b node tests/sort.mjs port ru full bio 9
run help_p node tests/help.mjs port es alle hof 12
FF=1 run help_l node tests/help.mjs land ru leitung markt 14
FF=1 run help_b node tests/help.mjs port en leitung bio 14
run t9 node tests/test9b.mjs strom markt 9
run t9_dorf node tests/test9b.mjs markt dorf 9
run t9_bio node tests/test9b.mjs schule bio 9
run range_dorf_de node tests/range.mjs land de dorf
run range_dorf_ru node tests/range.mjs port ru dorf
run range_markt_en node tests/range.mjs port en markt
run range_markt_es node tests/range.mjs land es markt
run range_bio_es node tests/range.mjs port es bio
run range_bio_de node tests/range.mjs land de bio
run t9_gross node tests/test9b.mjs schule gross 9
run range_gross_en node tests/range.mjs port en gross
run range_gross_ru node tests/range.mjs land ru gross
run gross_de node tests/gross.mjs port de
run gross_en node tests/gross.mjs land en
run gross_es node tests/gross.mjs land es
run gross_ru node tests/gross.mjs port ru
FF=1 run help_g node tests/help.mjs land de leitung gross 14
run t9_fein node tests/test9b.mjs schule feinkost 9
run range_fein_de node tests/range.mjs land de feinkost
run range_fein_es node tests/range.mjs port es feinkost
run fein_de node tests/fein.mjs port de
run fein_en node tests/fein.mjs land en
run fein_es node tests/fein.mjs land es
run fein_ru node tests/fein.mjs port ru
FF=1 run help_f node tests/help.mjs port es leitung feinkost 14
run t9_bahn node tests/test9b.mjs schule bahnhof 9
run range_bahn_en node tests/range.mjs land en bahnhof
run range_bahn_ru node tests/range.mjs port ru bahnhof
run bahn_de node tests/bahn.mjs port de
run bahn_en node tests/bahn.mjs land en
run bahn_es node tests/bahn.mjs port es
run bahn_ru node tests/bahn.mjs land ru
FF=1 run help_bahn node tests/help.mjs land en leitung bahnhof 14
blk 2
for f in port land; do for l in de en es ru; do run stadtneu_${f}_$l node tests/stadt.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do run werk_${f}_$l node tests/werk.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do run v031_${f}_$l node tests/v031.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do run erfolge_${f}_$l node tests/erfolge.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do run kreis_${f}_$l node tests/kreis.mjs $f $l; done; done
# Waren (0.35): Blasen, Stadtlager, Auftragsbrett, Stadtruf, Lieferkorb, stadtfrischer Spieltag
for f in port land; do for l in de en es ru; do run waren_${f}_$l node tests/waren.mjs $f $l; done; done
# Geldsenken, Teil 1 (0.36): Ausbaustufen, Wohlfühl-Bonus, Grundstücke, Deko und Wege für Taler
for f in port land; do for l in de en es ru; do run ausbau_${f}_$l node tests/ausbau.mjs $f $l; done; done
# Geldsenken, Teil 2 (0.37): Stadthelfer, Stadtprojekte, Gewinn abführen, Baustoffhandel
for f in port land; do for l in de en es ru; do run helfer_${f}_$l node tests/helfer.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do run extras_${f}_$l node tests/extras.mjs $f $l; done; done
for f in port land; do run blasen_$f node tests/blasen.mjs $f; done
for f in port land; do run karte_$f node tests/karte.mjs $f; done
blk 3
for f in port land; do for l in de en es ru; do run chronik_${f}_$l node tests/chronik.mjs $f $l; done; done
# Die Stadtkarte als Hauptmenü (0.41): Start, Menü der Karte, Rückwege, Spielstände, Eingänge für Gebäude
for f in port land; do for l in de en es ru; do run menue_${f}_$l node tests/menue.mjs $f $l; done; done
# Die Milchwache (0.42): Eingang am Wachhaus, Kampf, Truhen, Training, Brotzeit
for f in port land; do for l in de en es ru; do run kampf_${f}_$l node tests/kampf.mjs $f $l; done; done
# Version 0.49: Tafel „Während du weg warst“, Wachdienst, Statistik, Vibration
for f in port land; do for l in de en es ru; do run weg_${f}_$l node tests/weg.mjs $f $l; done; done
# Version 0.50: Wochenkarte, Saison, Namen der Wächter
for f in port land; do for l in de en es ru; do run woche_${f}_$l node tests/woche.mjs $f $l; done; done
# Bauanleitung 0.51 bis 0.59: Zoom-Grenze und Übersicht, Figuren, Prolog und Notizbuch, Tutorial-Laden, Hofladen mit 20 Sternen,
# Übergabe an die Stadt, Grafik im Laden und auf der Karte, Kapitel und Finale. Diese Tests laden ohne `?titel`.
for f in port land; do run zoom_$f node tests/zoom.mjs $f; done
run galerie node tests/galerie.mjs
for f in port land; do for l in de en es ru; do run prolog_${f}_$l node tests/prolog.mjs $f $l; done; done
blk 4
for f in port land; do for l in de en es ru; do TMO=600 run lehrjahr_${f}_$l node tests/lehrjahr.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do TMO=600 run hof20_${f}_$l node tests/hof20.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do TMO=600 run uebergabe_${f}_$l node tests/uebergabe.mjs $f $l; done; done
# Dieselbe Übergabe, wenn vorher schon ein Geschenk in die Stadt kam (Weihnachtsbaum aus dem Advent)
for f in port land; do TMO=600 run uebergabe_geschenk_$f node tests/uebergabe.mjs $f de geschenk; done
for f in port land; do for l in de en es ru; do TMO=600 run kapitel_${f}_$l node tests/kapitel.mjs $f $l; done; done
TMO=1200 run ersttag node tests/ersttag.mjs
for f in port land klein; do run ladenbild_$f node tests/ladenbild.mjs $f alle; done
for f in port land; do run kartenbild_$f node tests/kartenbild.mjs $f; done
# Karte im schrägen Blick (seit 0.99.8): vergessene Grafik, Bögen, Ausbau, Dächer, Blatt, Verstecke und Kostüme
for f in port land; do TMO=900 run karte3d_$f node tests/karte3d.mjs $f; done
# Version 0.60: Schmuck als Belohnung für Erfolge
for f in port land; do for l in de en es ru; do run schmuck_${f}_$l node tests/schmuck.mjs $f $l; done; done
run regeln_schmuck bash -c 'npx esbuild tests/schmuck.ts --bundle --platform=node --outfile=/tmp/schmuck.cjs --log-level=error && node /tmp/schmuck.cjs'
for f in port land; do for l in de en es ru; do run kunden_${f}_$l node tests/kunden.mjs $f $l; done; done
run regeln_kunden bash -c 'npx esbuild tests/kunden.ts --bundle --platform=node --outfile=/tmp/kunden.cjs --log-level=error && node /tmp/kunden.cjs'
run regeln_kurz node tests/kurz.mjs
# Version 0.62: Spielstand sichern und zurückholen
for f in port land; do for l in de en es ru; do run sichern_${f}_$l node tests/sichern.mjs $f $l; done; done
run regeln_sichern bash -c 'npx esbuild tests/sichern.ts --bundle --platform=node --outfile=/tmp/sichern.cjs --log-level=error && node /tmp/sichern.cjs'
# Version 0.63: Schalter „Kniffelig“ und Balancing
for f in port land; do for l in de en es ru; do run kniffelig_${f}_$l node tests/kniffelig.mjs $f $l; done; done
run regeln_kniffelig bash -c 'npx esbuild tests/kniffelig.ts --bundle --platform=node --outfile=/tmp/kniffelig.cjs --log-level=error && node /tmp/kniffelig.cjs'
for f in port land; do for l in de en es ru; do run smiley_${f}_$l node tests/smiley.mjs $f $l; done; done
run regeln_smiley bash -c 'npx esbuild tests/smiley.ts --bundle --platform=node --outfile=/tmp/smiley.cjs --log-level=error && node /tmp/smiley.cjs'
# Version 0.65: Rückmeldung für die Testrunde
for f in port land; do for l in de en es ru; do run rueckmeldung_${f}_$l node tests/rueckmeldung.mjs $f $l; done; done
# Abschicken (seit 0.99.56): die Zwischenstelle zu Discord, mit nachgebautem Discord
run rueckmeldungsdienst node tests/rueckmeldungsdienst.mjs
# Version 0.66: Hilfe zur Stadt im Notizbuch
for f in port land; do for l in de en es ru; do run stadthilfe_${f}_$l node tests/stadthilfe.mjs $f $l; done; done
# Handy-Erinnerungen (seit 0.67): nur in der App, hier mit nachgebautem Gerät. Die Regeln laufen in Berliner Zeit.
for f in port land; do for l in de en es ru; do run erinnerung_${f}_$l node tests/erinnerung.mjs $f $l; done; done
run regeln_erinnerung bash -c 'npx esbuild tests/erinnerung.ts --bundle --platform=node --outfile=/tmp/erinnerung.cjs --log-level=error && TZ=Europe/Berlin node /tmp/erinnerung.cjs'
# Mehr Deko und Läden einrichten (seit 0.68)
for f in port land; do for l in de en es ru; do run einrichtung_${f}_$l node tests/einrichtung.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do run regal_${f}_$l node tests/regal.mjs $f $l; done; done
run regal_lang_de node tests/regal.mjs lang de
for f in port land lang; do run greifen_$f node tests/greifen.mjs $f; done
for f in port land; do TMO=900 run einraeumen_$f node tests/einraeumen.mjs $f; done
run regeln_einrichtung bash -c 'npx esbuild tests/einrichtung.ts --bundle --platform=node --outfile=/tmp/einrichtung.cjs --log-level=error && node /tmp/einrichtung.cjs'
# Version 0.69: Meisterprüfungen und Tages-Challenge (Ideen 10 und 11)
for f in port land; do for l in de en es ru; do run meister_${f}_$l node tests/meister.mjs $f $l; done; done
run regeln_meister bash -c 'npx esbuild tests/meister.ts --bundle --platform=node --outfile=/tmp/meister.cjs --log-level=error && node /tmp/meister.cjs'
# Version 0.70: Feste im Kalender, Advent und Silvester (feste Uhr)
for f in port land; do for l in de en es ru; do run feste_${f}_$l node tests/feste.mjs $f $l; done; done
run regeln_feste bash -c 'npx esbuild tests/feste.ts --bundle --platform=node --outfile=/tmp/feste.cjs --log-level=error && node /tmp/feste.cjs'
# Mehr Feste im Kalender: Fasching, Ostern (Eier suchen), Spiel-Geburtstag (feste Uhr 2027/2028)
for f in port land; do for l in de en es ru; do run feste2_${f}_$l node tests/feste2.mjs $f $l; done; done
# Mehr Feste im Kalender, Teil 2: Tag der Milch, Erntefest (Kürbisse von Graf Schimmel), Sankt Martin (feste Uhr 2027)
for f in port land; do for l in de en es ru; do run feste3_${f}_$l node tests/feste3.mjs $f $l; done; done
# Musik aus Suno: Lieder je Ort, Wechsel im Laden, Einstellung, kurze Melodien; mit de zusätzlich jedes Lied offline gerechnet. aufnahme: keine Nähte, keine Aussetzer
for f in port land; do for l in de en es ru; do run musik_${f}_$l node tests/musik.mjs $f $l; done; done
run regeln_musik bash -c 'npx esbuild tests/musik.ts --bundle --platform=node --outfile=/tmp/musik.cjs --log-level=error && node /tmp/musik.cjs'
run aufnahme node tests/aufnahme.mjs
# Version 0.72: Jacki läuft über die Karte
for f in port land; do for l in de en es ru; do run jacki_${f}_$l node tests/jacki.mjs $f $l; done; done
# Version 0.73: Fotomodus mit Postkarte
for f in port land; do for l in de en es ru; do run foto_${f}_$l node tests/foto.mjs $f $l; done; done
# Version 0.74: Sehen und Bewegung (große Schrift, weniger Bewegung, Farben für Rot-Grün-Schwäche)
for f in port land; do for l in de en es ru; do run sehen_${f}_$l node tests/sehen.mjs $f $l; done; done
# Version 0.75: Überraschungen im Laden (Idee 3): bunte Tage, Besuch aus der Geschichte, Graf Schimmel verkleidet (feste Uhr Mitte November)
for f in port land; do for l in de en es ru; do run ueberraschung_${f}_$l node tests/ueberraschung.mjs $f $l; done; done
run regeln_ueberraschung bash -c 'npx esbuild tests/ueberraschung.ts --bundle --platform=node --outfile=/tmp/ueberraschung.cjs --log-level=error && node /tmp/ueberraschung.cjs'
# Kundschaft geht mit Tüte heim, kleine Helfer zum Antippen
for f in port land; do for l in de en es ru; do run kundschaft_${f}_$l node tests/kundschaft.mjs $f $l; done; done
run regeln_kundschaft bash -c 'npx esbuild tests/kundschaft.ts --bundle --platform=node --outfile=/tmp/kundschaft.cjs --log-level=error && node /tmp/kundschaft.cjs'
# Der Bestellzettel zeigt, was noch fehlt, und beim Antippen leuchtet die passende Ware (Idee 2 aus der Durchsicht nach 0.99.5); „handy“ und ru mit großer Schrift
for f in port land; do for l in de en es ru; do TMO=600 run bestellzettel_${f}_$l node tests/bestellzettel.mjs $f $l; done; done
for l in de es ru; do TMO=600 run bestellzettel_handy_$l node tests/bestellzettel.mjs handy $l; done
# Mehr Klang (Idee 8 nach 0.77): Umgebung auf der Karte, Regler „Umgebung“; mit de zusätzlich offline gerechnet
for f in port land; do for l in de en es ru; do TMO=900 run klang_${f}_$l node tests/klang.mjs $f $l; done; done
run regeln_klang bash -c 'npx esbuild tests/klang.ts --bundle --platform=node --outfile=/tmp/klang.cjs --log-level=error && node /tmp/klang.cjs'
# Version 0.78: Gerüst „Sammlung“ im Notizbuch (Seiten für Waren, Gegner, Geschenke, Tiere melden sich dort an)
for f in port land; do for l in de en es ru; do run sammlung_${f}_$l node tests/sammlung.mjs $f $l; done; done
# Geschenke und Post der Kundschaft (Idee 5): Post nach dem Tag und auf der Karte, Brief, Mütze für Jacki, Seite „Geschenke“, Fensterbank
for f in port land; do for l in de en es ru; do run geschenke_${f}_$l node tests/geschenke.mjs $f $l; done; done
run regeln_geschenke bash -c 'npx esbuild tests/geschenke.ts --bundle --platform=node --outfile=/tmp/geschenke.cjs --log-level=error && TZ=Europe/Berlin node /tmp/geschenke.cjs'
# Waren-Album und Gegner-Album (Idee 4 nach 0.77, seit 0.83). Heißt „funde“, weil waren.mjs die Waren der Stadt prüft.
for f in port land; do for l in de en es ru; do run funde_${f}_$l node tests/funde.mjs $f $l; done; done
run regeln_funde bash -c 'npx esbuild tests/funde.ts --bundle --platform=node --outfile=/tmp/funde.cjs --log-level=error && node /tmp/funde.cjs'
# Leben auf der Karte (Ideen 1 und 2): Tiere ziehen ein, Kundschaft aus dem Album in der Stadt, Tierbuch, Ladentiere
for f in port land; do for l in de en es ru; do run leben_${f}_$l node tests/leben.mjs $f $l; done; done
run regeln_leben bash -c 'npx esbuild tests/leben.ts --bundle --platform=node --outfile=/tmp/leben.cjs --log-level=error && node /tmp/leben.cjs'
# Landschaft der Karte (G2, seit 0.84): Felder und Hecken mit Plan, Baumsorten, vier Jahreszeiten (braucht dist-town: npx vite build -c vite.town.config.ts)
run regeln_landschaft bash -c 'npx esbuild tests/landschaft.ts --bundle --platform=node --outfile=/tmp/landschaft.cjs --log-level=error && node /tmp/landschaft.cjs'
run landschaft node tests/landschaft.mjs
# Spielarten der Wohnhäuser (G3, seit 0.85): Regeln ohne Browser, dann die Bilder und die Karte (braucht dist-town)
run regeln_haeuser bash -c 'npx esbuild tests/haeuser.ts --bundle --platform=node --outfile=/tmp/haeuser.cjs --log-level=error && node /tmp/haeuser.cjs'
run haeuser node tests/haeuser.mjs
# Weitblick als Landkarte (G4, seit 0.86): Überblendung, Bänder und Nadeln, Tipp fliegt hin, vier Jahreszeiten (braucht dist-town)
for f in port land; do TMO=900 run weitblick_$f node tests/weitblick.mjs $f; done
# Schilder, Knöpfe und Schrift aus Material (G5, seit 0.87): Schriften geladen, Symbole, Handschrift, Holzknöpfe, Blätter aus Pappe
for f in port land; do for l in de en es ru; do run material_${f}_$l node tests/material.mjs $f $l; done; done
# Der Laden aus Material (G6, seit 0.88): Holz, Backstein, Fliesen, Stahl, Birke; Preisschilder aus Papier, Kreidetafel. Regeln ohne Browser, dann alle sieben Läden
run regeln_laden bash -c 'npx esbuild tests/laden.ts --bundle --platform=node --outfile=/tmp/laden.cjs --log-level=error && node /tmp/laden.cjs'
for f in port land; do for l in de en; do run laden_${f}_$l node tests/laden.mjs $f $l; done; done
# Logo und Titelbild (G8, seit 0.90): Regeln ohne Browser (Maler, Sonne, Wolke, Wortbild), dann das Hauptmenü in beiden Formaten
run regeln_titelbild bash -c 'npx esbuild tests/titelbild.ts --bundle --platform=node --outfile=/tmp/titelbild.cjs --log-level=error && node /tmp/titelbild.cjs'
for f in port land; do for l in de en es ru; do run titel_${f}_$l node tests/titel.mjs $f $l; done; done
# Neues Logo überall (seit 0.91): Teile des Titelbilds als große Bilder für App-Symbol, Startbild, Feature-Grafik und Web-App-Symbole
run teile node tests/teile.mjs
# Flüssiger (seit 0.92): gemerkte Formen malen dasselbe Bild wie Phasers eigener Weg, Texte und Bilder gehen nur bei Änderungen in die Grafikkarte
run tempo_port node tests/tempo.mjs port
run tempo_land node tests/tempo.mjs land
run tempo_handy node tests/tempo.mjs port handy
# Schneller zeichnen, gleichmäßiger Takt am Handy, Schärfe nach Tempo (seit 0.99.14).
run zeichnen_handy node tests/zeichnen.mjs handy
run zeichnen_rechner node tests/zeichnen.mjs rechner
# Dasselbe Bild mit weniger Arbeit: Karte beim Schieben, Balken im Spieltag, Laden nach einem Tipp (seit 0.99.14).
run tempo_karte_port node tests/tempo_karte.mjs port
run tempo_karte_land node tests/tempo_karte.mjs land
run tempo_tag_port node tests/tempo_tag.mjs port
run tempo_tag_land node tests/tempo_tag.mjs land
run tempo_laden_port node tests/tempo_laden.mjs port
run tempo_laden_land node tests/tempo_laden.mjs land
run vorab_port node tests/vorab.mjs port
run vorab_land node tests/vorab.mjs land
run regeln_schaerfe bash -c 'npx esbuild tests/schaerfe.ts --bundle --platform=node --outfile=/tmp/schaerfe.cjs --log-level=error && node /tmp/schaerfe.cjs'
# Logikfehler aus der Durchsicht (seit 0.99): XP-Reste, Kassenkraft, Ware in der Hand, volle Fächer, fester Tag, Laden im Minus, Doppeltipps
for f in port land; do for l in de en es ru; do run logik_${f}_$l node tests/logik.mjs $f $l; done; done
# Zufallstipper (seit 0.99): Tausende Tipps kreuz und quer, ohne zu zeichnen
run zufall_bauhof node tests/zufall.mjs port de 1 stadt 30 Bauhof
run zufall_laden node tests/zufall.mjs land en 2 hof 30 Game
run zufall_karte node tests/zufall.mjs port ru 3 gross 30 Map
# Belohnungen (seit 0.93): Münzen fliegen in die Kasse, dann zählt sie hoch
run belohnung_port node tests/belohnung.mjs port
run belohnung_land node tests/belohnung.mjs land
# Sammeln: Tagesgeschenk, Puzzle mit Jackis Fotos, Lohn für volle Album-Blätter; „handy“ ist ein schmales Handy mit 360 × 780
for l in de en es ru; do for f in port land handy; do for t in a b; do run sammeln_${f}_${l}_$t node tests/sammeln.mjs $f $l $t; done; done; done
# Der Zettel „Heute“ (seit 0.99.2): Aussehen und Texte überall (a), Wege und Belohnungen einmal je Sprache (b, c), Fest und voller Zettel (d)
for l in de en es ru; do for f in port land handy; do run zettel_${f}_${l}_a node tests/zettel.mjs $f $l a; done; done
for t in b c; do run zettel_port_de_$t node tests/zettel.mjs port de $t; run zettel_land_en_$t node tests/zettel.mjs land en $t; run zettel_handy_es_$t node tests/zettel.mjs handy es $t; run zettel_land_ru_$t node tests/zettel.mjs land ru $t; done
for f in port land handy; do for l in es ru; do run zettel_${f}_${l}_d node tests/zettel.mjs $f $l d; done; done; run zettel_port_de_d node tests/zettel.mjs port de d; run zettel_land_en_d node tests/zettel.mjs land en d
run regeln_heute bash -c 'npx esbuild tests/heute.ts --bundle --platform=node --outfile=/tmp/heute.cjs --log-level=error && node /tmp/heute.cjs'
# Neues kommt einzeln (seit 0.99.4): je Morgen eine neue Sache, je Abend eine Erklärung, ruhiges Titelbild am Anfang
for l in de en es ru; do for t in a b; do run lehrplan_port_${l}_$t node tests/lehrplan.mjs port $l $t; done; done
run lehrplan_land_en_a node tests/lehrplan.mjs land en a; run lehrplan_land_de_b node tests/lehrplan.mjs land de b; run lehrplan_handy_ru_a node tests/lehrplan.mjs handy ru a; run lehrplan_handy_es_b node tests/lehrplan.mjs handy es b
run regeln_lehrplan bash -c 'npx esbuild tests/lehrplan.ts --bundle --platform=node --outfile=/tmp/lehrplan.cjs --log-level=error && node /tmp/lehrplan.cjs'
# Einstieg für neue Spieler (seit 0.99.10): Helfer als Belohnung, Karten erst später, Hinweis „Tippen für weiter“
for f in port land; do for l in de en es ru; do run einstieg_${f}_$l node tests/einstieg.mjs $f $l; done; done
for l in de ru; do run einstieg_handy_$l node tests/einstieg.mjs handy $l; done
# Neues zum Ausgeben und Freuen (seit 0.99.12): Sahne-Laden mit zwei Reitern, Torte, Flaschenorgel, Tupfer; Extras, Wunschzettel, Kuckucksuhr und Kassenlade im Laden; Freuden auf der Karte
for f in port land; do for l in de en es ru; do TMO=900 run sahne_${f}_$l node tests/sahne.mjs $f $l; TMO=900 run ladenextras_${f}_$l node tests/ladenextras.mjs $f $l; TMO=900 run karte_geld_${f}_$l node tests/karte_geld.mjs $f $l; done; done
for t in sahne ladenextras karte_geld; do TMO=900 run ${t}_lang_de node tests/$t.mjs lang de; done
# Schöne Stadt, Milchseilbahn, Festprogramm, Milchmurmelbahn und Fassade (seit 0.99.13)
for l in de en es ru; do TMO=1500 run schoen_a_port_$l node tests/schoen_a.mjs port $l; TMO=1500 run schoen_b_port_$l node tests/schoen_b.mjs port $l; done
for l in de ru; do TMO=1500 run schoen_a_land_$l node tests/schoen_a.mjs land $l; TMO=1500 run schoen_b_land_$l node tests/schoen_b.mjs land $l; done
TMO=1500 run schoen_a_lang_de node tests/schoen_a.mjs lang de
TMO=1500 run schoen_b_lang_es node tests/schoen_b.mjs lang es
for f in port land; do for l in de en es ru; do TMO=900 run murmelbahn_${f}_$l node tests/murmelbahn.mjs $f $l; done; done
TMO=900 run murmelbahn_lang_de node tests/murmelbahn.mjs lang de
# Tageskarten (seit 0.99.5): drei Karten vor der Schicht, eine kommt mit in den Tag
for l in de en es ru; do for t in a b; do run karten_port_${l}_$t node tests/karten.mjs port $l $t; run karten_land_${l}_$t node tests/karten.mjs land $l $t; done; done
for l in de ru; do for t in a b; do run karten_handy_${l}_$t node tests/karten.mjs handy $l $t; done; done
run regeln_karten bash -c 'npx esbuild tests/karten.ts --bundle --platform=node --outfile=/tmp/karten.cjs --log-level=error && node /tmp/karten.cjs'
# Knöpfe, die gerade neu gebaut wurden, nehmen den Tipp sofort an (0.99.3)
run tippen_port node tests/tippen.mjs port de; run tippen_land node tests/tippen.mjs land en
run regeln_sammeln bash -c 'npx esbuild tests/sammeln.ts --bundle --platform=node --outfile=/tmp/sammeln.cjs --log-level=error && TZ=Europe/Berlin node /tmp/sammeln.cjs'
run ganz node tests/ganz.mjs
# Startbild und Fahrt in den Laden (seit 0.98)
run start_port node tests/start.mjs port de
run start_land node tests/start.mjs land de
run start_en node tests/start.mjs port en
run start_es node tests/start.mjs land es
run start_ru node tests/start.mjs port ru
# Der Tagesabschluss als kleine Feier, Rufe im Laden, Schilder auf freiem Platz (seit 0.96); „lang“ ist ein langes Handy (360 × 780)
for f in port land; do for l in de en es ru; do run feiern_${f}_$l node tests/feiern.mjs $f $l; done; done
run feiern_lang_de node tests/feiern.mjs lang de
run schrift node tests/schrift.mjs
run regeln_story bash -c 'npx esbuild tests/story.ts --bundle --platform=node --outfile=/tmp/story.cjs --log-level=error && node /tmp/story.cjs'
# Regeln ohne Browser (wenige Sekunden): Aufstellung auf der Karte und der neue Kreislauf (0.34).
run regeln_layout bash -c 'npx esbuild tests/layout.ts --bundle --platform=node --outfile=/tmp/layout.cjs --log-level=error && node /tmp/layout.cjs'
run regeln_kreis bash -c 'npx esbuild tests/kreis.ts --bundle --platform=node --outfile=/tmp/kreis.cjs --log-level=error && node /tmp/kreis.cjs'
run regeln_kampf bash -c 'npx esbuild tests/kampf.ts --bundle --platform=node --outfile=/tmp/kampf.cjs --log-level=error && node /tmp/kampf.cjs'
# Aufräum-Rätsel ohne Uhr (Idee 10 nach 0.91)
for f in port land; do for l in de en es ru; do run raetsel_${f}_$l node tests/raetsel.mjs $f $l; done; done
run regeln_raetsel bash -c 'npx esbuild tests/raetsel.ts --bundle --platform=node --outfile=/tmp/raetsel.cjs --log-level=error && node /tmp/raetsel.cjs'
# Fehler aus der Durchsicht von 0.99.5 (behoben in 0.99.6), ein Test je Paket.
# a: Spielstand sichern, Pausen, Tafeln, alte Browser; b: Laden; c: Stadtkarte; d: Bauhof und Milchwache; e: Rätsel, Tages-Challenge, Geschichte, Ton; f: Zettel, Feste, Sammeln, Erfolge; g: Bilder
for f in port land; do for l in de en es ru; do TMO=600 run repariert_a_${f}_${l}_1 node tests/repariert_a.mjs $f $l zeiger,doppelt,vollbild,speicher,tages,code; TMO=600 run repariert_a_${f}_${l}_2 node tests/repariert_a.mjs $f $l holen,weg,sehen,ohnegl,rund; done; done
run regeln_repariert_a bash -c 'npx esbuild tests/repariert_a.ts --bundle --platform=node --outfile=/tmp/repariert_a.cjs --log-level=error && node /tmp/repariert_a.cjs'
for f in port land; do TMO=900 run repariert_b_${f}_de node tests/repariert_b.mjs $f de; done
for f in port land; do for l in en es ru; do TMO=900 run repariert_b_${f}_$l node tests/repariert_b.mjs $f $l pleite,jaeger,schule,kontrolle; done; done
run regeln_repariert_b bash -c 'npx esbuild tests/repariert_b.ts --bundle --platform=node --outfile=/tmp/repariert_b.cjs --log-level=error && node /tmp/repariert_b.cjs'
for f in port land; do for l in de en es ru; do TMO=600 run repariert_c_${f}_${l}_1 node tests/repariert_c.mjs $f $l weit,abbruch,graf,blatt,brett,voll; TMO=600 run repariert_c_${f}_${l}_2 node tests/repariert_c.mjs $f $l wunsch,tausch,kasse,jacki,eule,eier; done; done
run regeln_repariert_c bash -c 'npx esbuild tests/repariert_c.ts --bundle --platform=node --outfile=/tmp/repariert_c.cjs --log-level=error && TZ=Europe/Berlin node /tmp/repariert_c.cjs'
for f in port land; do for l in de en es ru; do for t in bauhof wache; do run repariert_d_${t}_${f}_$l node tests/repariert_d.mjs $f $l $t; done; done; done
run regeln_repariert_d bash -c 'npx esbuild tests/repariert_d.ts --bundle --platform=node --outfile=/tmp/repariert_d.cjs --log-level=error && node /tmp/repariert_d.cjs'
for f in port land; do for l in de en es ru; do for t in a b c; do run repariert_e_${f}_${l}_$t node tests/repariert_e.mjs $f $l $t; done; done; done
for f in port land; do run repariert_e_${f}_de_d node tests/repariert_e.mjs $f de d; done
for f in port land; do for l in de en es ru; do TMO=600 run repariert_f_${f}_$l node tests/repariert_f.mjs $f $l; done; done
run regeln_repariert_f bash -c 'npx esbuild tests/repariert_f.ts --bundle --platform=node --outfile=/tmp/repariert_f.cjs --log-level=error && TZ=Europe/Berlin node /tmp/repariert_f.cjs'
run repariert_g_port node tests/repariert_g.mjs port de; run repariert_g_land node tests/repariert_g.mjs land en
# Neues zum Ausgeben und Freuen (seit 0.99.12): Preise, Reihenfolge, Spielstand, Urkunden
run regeln_ausgaben bash -c 'npx esbuild tests/ausgaben.ts --bundle --platform=node --format=esm --outfile=/tmp/ausgaben.mjs --log-level=error && node /tmp/ausgaben.mjs'
# Seit 0.99.54 stehen hier alle Tests. Diese liefen vorher nur von Hand. `env` statt Wert davor, damit lauf.mjs die Angaben mitnimmt.
U=file:///home/user/milchwerk/dist-single/index.html; CH=${CHROME:-/usr/bin/google-chrome}
run atelier_land_de_hof env URL=$U CHROME=$CH node tests/atelier.mjs land de hof
run auszeichnung_land_de env URL=$U CHROME=$CH node tests/auszeichnung.mjs land de
run baender35 env URL=$U CHROME=$CH node tests/baender35.mjs
for l in de ru; do run bauhof_$l env CHROME=$CH node tests/bauhof.mjs $l; VW=1280 VH=720 run bauhof_quer_$l env CHROME=$CH node tests/bauhof.mjs $l; done
run bildfilter env CHROME=$CH node tests/bildfilter.mjs
run bildrate_land_de env URL=$U CHROME=$CH node tests/bildrate.mjs land de
run bonbild_land_de env URL=$U CHROME=$CH node tests/bonbild.mjs land de
run feier36 env CHROME=$CH node tests/feier36.mjs
run fensterWetter_land env URL=$U CHROME=$CH node tests/fensterWetter.mjs land
run filialen41 env BILDER=/tmp/t URL=$U CHROME=$CH node tests/filialen41.mjs
run geschichten35 env CHROME=$CH node tests/geschichten35.mjs
run handyprobe bash -c 'node tests/handytest.mjs /tmp/t/Handytest.html && node tests/handyprobe.mjs /tmp/t/Handytest.html'
run jacki38 env BILDER=/tmp/t URL=$U CHROME=$CH node tests/jacki38.mjs
run kamerafahrt34 env URL=$U CHROME=$CH node tests/kamerafahrt34.mjs
run kanten33 env URL=$U CHROME=$CH node tests/kanten33.mjs
run karte35 env BILDER=/tmp/t URL=$U CHROME=$CH node tests/karte35.mjs
run kartenTeam_land_de env URL=$U CHROME=$CH node tests/kartenTeam.mjs land de
run kaufjubel env URL=$U CHROME=$CH node tests/kaufjubel.mjs
run leihmatte_handy_es env URL=$U CHROME=$CH node tests/leihmatte.mjs handy es
run leistungsprofil_land_6 env URL=$U CHROME=$CH node tests/leistungsprofil.mjs land 6
run leitung_land_de env URL=$U CHROME=$CH node tests/leitung.mjs land de
run marktKasse39 env BILDER=/tmp/t URL=$U CHROME=$CH node tests/marktKasse39.mjs
run marktgeschichten_bild env CHROME=$CH node tests/marktgeschichten.mjs
run molkerei_land_de env URL=$U CHROME=$CH node tests/molkerei.mjs land de
run pause env URL=$U CHROME=$CH node tests/pause.mjs
run pctest bash -c 'node tests/handytest.mjs /tmp/t/PC-Test.html --pc && node tests/pctest.mjs /tmp/t/PC-Test.html /tmp/t/PC-Bericht.json'
run raeume_land env URL=$U CHROME=$CH node tests/raeume.mjs land
run reserven46 env URL=$U CHROME=$CH node tests/reserven46.mjs
run sammeln34 env URL=$U CHROME=$CH node tests/sammeln34.mjs
run spiel37 env BILDER=/tmp/t URL=$U CHROME=$CH node tests/spiel37.mjs
run stadtAlltag env URL=$U CHROME=$CH node tests/stadtAlltag.mjs
run stadtbild32 env URL=$U CHROME=$CH node tests/stadtbild32.mjs
run stadtproduktion51 env URL=$U CHROME=$CH node tests/stadtproduktion51.mjs
run stadtruhe52 env URL=$U CHROME=$CH node tests/stadtruhe52.mjs
run stadttakt env URL=$U CHROME=$CH node tests/stadttakt.mjs
run stadtwege_land_de env URL=$U CHROME=$CH node tests/stadtwege.mjs land de
run stadtzeit env URL=$U CHROME=$CH node tests/stadtzeit.mjs
run tabs env URL=$U CHROME=$CH node tests/tabs.mjs
run tempo_menue env URL=$U CHROME=$CH node tests/tempo_menue.mjs
run tour36 env BILDER=/tmp/t URL=$U CHROME=$CH node tests/tour36.mjs
run town_port_de env CHROME=$CH node tests/town.mjs port de
run vorhaben_land_de env URL=$U CHROME=$CH node tests/vorhaben.mjs land de
run vorplatz env CHROME=$CH node tests/vorplatz.mjs
run wachhilfe_land_de env URL=$U CHROME=$CH node tests/wachhilfe.mjs land de
run wachplan_land_de env URL=$U CHROME=$CH node tests/wachplan.mjs land de
run wachstube_land_de env URL=$U CHROME=$CH node tests/wachstube.mjs land de
run wechsel47 env URL=$U CHROME=$CH node tests/wechsel47.mjs
run werkfest43 env BILDER=/tmp/t URL=$U CHROME=$CH node tests/werkfest43.mjs
run werkfestNeustart43 env URL=$U CHROME=$CH node tests/werkfestNeustart43.mjs
run regeln_zielstand env CHROME=$CH node tests/zielstand.mjs
run regeln_atelier bash -c 'npx esbuild tests/atelier.ts --bundle --platform=node --outfile=/tmp/atelier.cjs --log-level=error && TZ=UTC node /tmp/atelier.cjs'
run regeln_bauschritt bash -c 'npx esbuild tests/bauschritt.ts --bundle --platform=node --outfile=/tmp/bauschritt.cjs --log-level=error && TZ=UTC node /tmp/bauschritt.cjs'
run regeln_filialen41 bash -c 'npx esbuild tests/filialen41.ts --bundle --platform=node --outfile=/tmp/filialen41.cjs --log-level=error && TZ=UTC node /tmp/filialen41.cjs'
run regeln_fortschritt35 bash -c 'npx esbuild tests/fortschritt35.ts --bundle --platform=node --outfile=/tmp/fortschritt35.cjs --log-level=error && TZ=UTC node /tmp/fortschritt35.cjs'
run regeln_genusstour36 bash -c 'npx esbuild tests/genusstour36.ts --bundle --platform=node --outfile=/tmp/genusstour36.cjs --log-level=error && TZ=UTC node /tmp/genusstour36.cjs'
run regeln_geschichten35 bash -c 'npx esbuild tests/geschichten35.ts --bundle --platform=node --outfile=/tmp/geschichten35.cjs --log-level=error && TZ=UTC node /tmp/geschichten35.cjs'
run regeln_ladentakt bash -c 'npx esbuild tests/ladentakt.ts --bundle --platform=node --outfile=/tmp/ladentakt.cjs --log-level=error && TZ=UTC node /tmp/ladentakt.cjs'
run regeln_marktgeschichten bash -c 'npx esbuild tests/marktgeschichten.ts --bundle --platform=node --outfile=/tmp/marktgeschichten.cjs --log-level=error && TZ=UTC node /tmp/marktgeschichten.cjs'
run regeln_mobilZeichnen49 bash -c 'npx esbuild tests/mobilZeichnen49.ts --bundle --platform=node --format=esm --outfile=/tmp/mobilZeichnen49.mjs --log-level=error && TZ=UTC node /tmp/mobilZeichnen49.mjs'
run regeln_stadtbilanz21 bash -c 'npx esbuild tests/stadtbilanz21.ts --bundle --platform=node --outfile=/tmp/stadtbilanz21.cjs --log-level=error && TZ=UTC node /tmp/stadtbilanz21.cjs'
run regeln_stadtschreiber bash -c 'npx esbuild tests/stadtschreiber.ts --bundle --platform=node --outfile=/tmp/stadtschreiber.cjs --log-level=error && TZ=UTC node /tmp/stadtschreiber.cjs'
run regeln_standschutz_alt bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_alt.cjs --log-level=error && TZ=UTC node /tmp/standschutz_alt.cjs alt'
run regeln_standschutz_leer bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_leer.cjs --log-level=error && TZ=UTC node /tmp/standschutz_leer.cjs leer'
run regeln_standschutz_geloescht bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_geloescht.cjs --log-level=error && TZ=UTC node /tmp/standschutz_geloescht.cjs geloescht'
run regeln_standschutz_import bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_import.cjs --log-level=error && TZ=UTC node /tmp/standschutz_import.cjs import'
run regeln_standschutz_eigener_import bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_eigener-import.cjs --log-level=error && TZ=UTC node /tmp/standschutz_eigener-import.cjs eigener-import'
run regeln_standschutz_ungesehen bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_ungesehen.cjs --log-level=error && TZ=UTC node /tmp/standschutz_ungesehen.cjs ungesehen'
run regeln_standschutz_entfernen bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_entfernen.cjs --log-level=error && TZ=UTC node /tmp/standschutz_entfernen.cjs entfernen'
run regeln_standschutz_leeren bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_leeren.cjs --log-level=error && TZ=UTC node /tmp/standschutz_leeren.cjs leeren'
run regeln_standschutz_wechsel bash -c 'npx esbuild tests/standschutz.ts --bundle --platform=node --outfile=/tmp/standschutz_wechsel.cjs --log-level=error && TZ=UTC node /tmp/standschutz_wechsel.cjs wechsel'
run regeln_stil bash -c 'npx esbuild tests/stil.ts --bundle --platform=node --outfile=/tmp/stil.cjs --log-level=error && TZ=UTC node /tmp/stil.cjs'
run regeln_supermarkt39 bash -c 'npx esbuild tests/supermarkt39.ts --bundle --platform=node --outfile=/tmp/supermarkt39.cjs --log-level=error && TZ=UTC node /tmp/supermarkt39.cjs'
run regeln_takt bash -c 'npx esbuild tests/takt.ts --bundle --platform=node --format=esm --outfile=/tmp/takt.mjs --log-level=error && TZ=UTC node /tmp/takt.mjs'
run regeln_viertelhilfe bash -c 'npx esbuild tests/viertelhilfe.ts --bundle --platform=node --outfile=/tmp/viertelhilfe.cjs --log-level=error && TZ=UTC node /tmp/viertelhilfe.cjs'
run regeln_viertelschutz bash -c 'npx esbuild tests/viertelschutz.ts --bundle --platform=node --outfile=/tmp/viertelschutz.cjs --log-level=error && TZ=UTC node /tmp/viertelschutz.cjs'
run regeln_wachhilfe bash -c 'npx esbuild tests/wachhilfe.ts --bundle --platform=node --outfile=/tmp/wachhilfe.cjs --log-level=error && TZ=UTC node /tmp/wachhilfe.cjs'
run regeln_wachlohn bash -c 'npx esbuild tests/wachlohn.ts --bundle --platform=node --outfile=/tmp/wachlohn.cjs --log-level=error && TZ=Europe/Berlin node /tmp/wachlohn.cjs'
# Nachgezogen für 0.99.54: Kulisse, Bewegungen, Last und Tempo in Laden und Stadt (ruck und bauhof brauchen dist-bauhof: npx vite build -c vite.bauhof.config.ts)
run regeln_kulisse bash -c 'npx esbuild tests/kulisse.ts --bundle --platform=node --outfile=/tmp/kulisse.cjs --log-level=error && TZ=UTC node /tmp/kulisse.cjs'
run ausblick env URL=$U CHROME=$CH node tests/ausblick.mjs
run produktion48 env URL=$U CHROME=$CH node tests/produktion48.mjs
run vorspulen env URL=$U CHROME=$CH node tests/vorspulen.mjs
run ladenanimation_land env URL=$U CHROME=$CH node tests/ladenanimation.mjs land
run ladenanimation_port env URL=$U CHROME=$CH node tests/ladenanimation.mjs port
run ladenlast env URL=$U CHROME=$CH node tests/ladenlast.mjs
run ladenstil_land_hof env URL=$U CHROME=$CH node tests/ladenstil.mjs land hof
run stadtleistung env URL=$U CHROME=$CH node tests/stadtleistung.mjs
run ruck env CHROME=$CH node tests/ruck.mjs
run ersterspieltag env URL=$U CHROME=$CH node tests/ersterspieltag.mjs land de
run hofgarten env URL=$U CHROME=$CH node tests/hofgarten.mjs
run regeln_dauer_neben bash -c 'npx esbuild tests/dauer_neben.ts --bundle --platform=node --outfile=/tmp/dauer_neben.cjs --log-level=error && TZ=UTC node /tmp/dauer_neben.cjs'
# Zurück-Taste und Escape schließen zuerst die offene Tafel (seit 0.99.54)
run regeln_zurueck bash -c 'npx esbuild tests/zurueck.ts --bundle --platform=node --outfile=/tmp/zurueck.cjs --log-level=error && TZ=UTC node /tmp/zurueck.cjs'
for f in port land; do for l in de en es ru; do TMO=900 run zurueck_${f}_$l node tests/zurueck.mjs $f $l; done; done
# Bilderpaket im 3D-Stil: Rahmen, Größe, Rückfall. Schriftbausteine, Schilder und Schwebetexte
run stilpaket node tests/stilpaket.mjs
for f in port land; do for l in de en es ru; do run schriftbausteine_${f}_$l node tests/schriftbausteine.mjs $f $l; done; done
# Ein Stadtfest, Startgeld von Oma Hanne, Dorfladen am selben Abend
run regeln_startgeld bash -c 'npx esbuild tests/startgeld.ts --bundle --platform=node --outfile=/tmp/startgeld.cjs --log-level=error && TZ=UTC node /tmp/startgeld.cjs'
for f in port land; do for l in de en es ru; do TMO=900 run startgeld_${f}_$l node tests/startgeld.mjs $f $l; done; done
for f in port land; do for l in de en es ru; do run grossfest_${f}_$l env URL=$U CHROME=$CH node tests/grossfest.mjs $f $l; done; done
# Was erst später erscheint: Knöpfe der Ziel-Tafel, Wachplan, Investitionen. Ziel-Tafel, Übertrag, Wache in hoch und Russisch
run spaeter_port_de node tests/spaeter.mjs port de; run spaeter_land_ru node tests/spaeter.mjs land ru
for t in vorhaben wachplan leitung wachhilfe; do run ${t}_port_de env URL=$U CHROME=$CH node tests/$t.mjs port de; run ${t}_land_ru env URL=$U CHROME=$CH node tests/$t.mjs land ru; done
# Strafen spürbar, eigene Griffe, Großandrang
run regeln_strafen bash -c 'npx esbuild tests/strafen.ts --bundle --platform=node --outfile=/tmp/strafen.cjs --log-level=error && TZ=UTC node /tmp/strafen.cjs'
for f in port land; do run schliessung_$f env URL=$U CHROME=$CH node tests/schliessung.mjs $f; done
for f in land port lang; do run kontrolle_$f env URL=$U CHROME=$CH node tests/kontrolle.mjs $f; done
for f in port land; do TMO=900 run handgriffe_${f}_a env URL=$U CHROME=$CH node tests/handgriffe.mjs $f a; run handgriffe_${f}_b env URL=$U CHROME=$CH node tests/handgriffe.mjs $f b; done
run handgriffe_handy_b env URL=$U CHROME=$CH node tests/handgriffe.mjs handy b
for f in port land; do for l in de en es ru; do run grossandrang_${f}_$l env URL=$U CHROME=$CH node tests/grossandrang.mjs $f $l; done; done
run grossandrang_handy_de env URL=$U CHROME=$CH node tests/grossandrang.mjs handy de; run grossandrang_handy_ru env URL=$U CHROME=$CH node tests/grossandrang.mjs handy ru
# Werkschicht: Regeln ohne Browser
run regeln_werkschicht bash -c 'npx esbuild tests/werkschicht.ts --bundle --platform=node --outfile=/tmp/werkschicht.cjs --log-level=error && TZ=UTC node /tmp/werkschicht.cjs'
# Foto der Stadt in Handy-Schärfe (das Bild zeigte dort nur zwei Drittel)
TMO=600 run foto_port_de_handy node tests/foto.mjs port de handy; TMO=600 run foto_land_ru_handy node tests/foto.mjs land ru handy
# Grundausbauten kommen in neue Märkte mit, 19 eigene Ausbauten je Markt (Regeln, Regal)
run regeln_mitbringen bash -c 'npx esbuild tests/mitbringen.ts --bundle --platform=node --format=esm --outfile=/tmp/mitbringen.mjs --log-level=error && node /tmp/mitbringen.mjs'
run regeln_eigenes bash -c 'node tests/zielstand.mjs tests/eigenes.ts'
for f in port land; do for l in de en es ru; do TMO=700 run regal_eigene_${f}_$l node tests/regal.mjs $f $l eigene; done; done
TMO=700 run regal_eigene_lang_de node tests/regal.mjs lang de eigene
for l in de es ru; do TMO=700 run regal_eigene_land_${l}_hoch node tests/regal.mjs land $l eigene hoch; done
TMO=700 run regal_eigene_port_ru_hoch node tests/regal.mjs port ru eigene hoch
# Bitten der Kundschaft (seit 0.99.54): Regeln, dann die Tafel von Zettel, Notizbuch und Kassenbon aus
run regeln_bitten bash -c 'npx esbuild tests/bitten.ts --bundle --platform=node --outfile=/tmp/bitten.cjs --log-level=error && node /tmp/bitten.cjs'
run bitten_port_de node tests/bitten.mjs port de
run bitten_land_ru node tests/bitten.mjs land ru
run lesbar_tafeln_port_de node tests/lesbar.mjs port de tafeln
run lesbar_tafeln_land_ru node tests/lesbar.mjs land ru tafeln
run freiraum_tafeln_port_de node tests/freiraum.mjs port de tafeln
# Baukasse und besondere Schichten (seit 0.99.54): Beträge, Griffe, Bauen, alte Spielstände
run regeln_baukasse bash -c 'npx esbuild tests/baukasse.ts --bundle --platform=node --outfile=/tmp/baukasse.cjs --log-level=error && TZ=UTC node /tmp/baukasse.cjs'
# Bauhof (seit 0.99.54): Feier nach dem Bauen, Schrift und Platz in allen Zuständen
for f in port land; do for l in de en es ru; do TMO=600 run fertigfeier_${f}_$l node tests/fertigfeier.mjs $f $l; done; done
for f in port kurz land; do TMO=900 run bauhofschrift_$f node tests/bauhofschrift.mjs $f alle; done
for l in de en es ru; do run lesbar_bauhof_port_$l node tests/lesbar.mjs port $l bauhof; run lesbar_bauhof_land_$l node tests/lesbar.mjs land $l bauhof; done
run freiraum_bauhof_port node tests/freiraum.mjs port de bauhof
# Rand der Karte (seit 0.99.54): acht Flächen, Ersatzwege, Tippflächen
for f in port land; do for l in de en es ru; do TMO=600 run rand_${f}_$l node tests/rand.mjs $f $l; done; done
run rand_lang_es node tests/rand.mjs lang es
run wortliste node tests/wortliste.mjs
# Werkschicht, Versand (seit 0.99.54): Schritte einer Lieferung, Handelsnetz als Ziel, die Szene in allen Ausgängen
run regeln_werkversand node tests/zielstand.mjs tests/werkversand.ts
run regeln_ziele bash -c 'npx esbuild bausteine/ziele.test.mjs --bundle --platform=node --outfile=/tmp/ziele.cjs --log-level=error && node /tmp/ziele.cjs'
for f in port land; do for l in de en es ru; do TMO=900 run werkversand_${f}_$l node tests/werkversand.mjs $f $l; done; done
for l in de ru; do TMO=900 run werkversand_kurz_$l node tests/werkversand.mjs kurz $l; done
TMO=900 run werkversand_gross_ru node tests/werkversand.mjs gross ru
# Eigene Ausbauten und besondere Schichten im Spieltag (seit 0.99.54)
for f in port land; do TMO=600 run eigenes_$f env URL=$U CHROME=$CH node tests/eigenes.mjs $f; done
for f in port land; do for l in de en es ru; do TMO=600 run bautag_${f}_$l env URL=$U CHROME=$CH node tests/bautag.mjs $f $l; done; done
TMO=600 run bautag_handy_ru env URL=$U CHROME=$CH node tests/bautag.mjs handy ru
for f in port land; do for l in de en es ru; do TMO=600 run bauabend_${f}_$l env URL=$U CHROME=$CH node tests/bauabend.mjs $f $l; done; done
TMO=600 run bauabend_kurz_es env URL=$U CHROME=$CH node tests/bauabend.mjs kurz es
TMO=600 run bauabend_gross_de env URL=$U CHROME=$CH node tests/bauabend.mjs gross de
# Die Werkschicht im Laden: die ganze Lieferung in festen Schritten, dazu drei Testspieler gegen die Zielwerte
for l in de en es ru; do TMO=600 run werkspiel_port_$l env URL=$U CHROME=$CH node tests/werkspiel.mjs port $l; done
for l in de en es ru; do TMO=600 run werkspiel_land_$l env URL=$U CHROME=$CH node tests/werkspiel.mjs land $l; done
for l in de en es ru; do TMO=600 run werkspiel_handy_$l env URL=$U CHROME=$CH node tests/werkspiel.mjs handy $l; done
TMO=900 run werkbilanz env URL=$U CHROME=$CH node tests/werkbilanz.mjs port
# Der Laden in der Schicht (seit 0.99.54): lesbar, nichts verdeckt, kein Wort abgeschnitten, Schilder vor dem Regal
for f in port gross kurz land; do TMO=900 run abgeschnitten_$f node tests/abgeschnitten.mjs $f alle; done
for l in de en ru es; do TMO=600 run lesbar_laden_port_$l node tests/lesbar.mjs port $l laden; done
for f in gross kurz land; do TMO=600 run lesbar_laden_${f}_de node tests/lesbar.mjs $f de laden; done
TMO=600 run lesbar_laden_land_ru node tests/lesbar.mjs land ru laden
for l in de ru; do TMO=900 run freiraum_laden_port_$l node tests/freiraum.mjs port $l laden; done
TMO=900 run freiraum_laden_land_de node tests/freiraum.mjs land de laden
# Abend und Milchwache (seit 0.99.54)
for l in de ru; do TMO=600 run lesbar_abend_port_$l node tests/lesbar.mjs port $l abend,wache; done
TMO=600 run lesbar_abend_land_ru node tests/lesbar.mjs land ru abend,wache
TMO=600 run lesbar_abend_kurz_es node tests/lesbar.mjs kurz es abend,wache
TMO=600 run lesbar_wache_land_de node tests/lesbar.mjs land de wache
TMO=900 run freiraum_abend_port_de node tests/freiraum.mjs port de abend,wache rechtecke
TMO=900 run freiraum_abend_land_ru node tests/freiraum.mjs land ru abend,wache rechtecke
TMO=900 run freiraum_abend_tippen_port_de node tests/freiraum.mjs port de abend tippen
# Karte: Schilder, Blasen, Bauleiste, Auftragsbrett, Eröffnung eines Markts
for f in port land; do for l in de en es ru; do TMO=600 run eroeffnung_${f}_$l node tests/eroeffnung.mjs $f $l; done; done
for l in de en es ru; do TMO=600 run lesbar_karte_port_$l node tests/lesbar.mjs port $l karte; TMO=600 run lesbar_karte_land_$l node tests/lesbar.mjs land $l karte; done
for l in de es ru; do TMO=900 run freiraum_karte_port_$l node tests/freiraum.mjs port $l karte; done
TMO=600 run regalbilder_kurz node tests/regalbilder.mjs kurz alle
TMO=600 run regalbilder_port_es node tests/regalbilder.mjs port es
for f in land port lang; do run ladenstil_vorn_$f env VORN=1 URL=$U CHROME=$CH node tests/ladenstil.mjs $f hof; done
# Milchwerk auf der Karte (seit 0.99.54): Tafel, Werkschicht, Post, Ansagen nacheinander, alter Stand mit Generalprobe. landgross: quer mit „Große Schrift“
TMO=900 run werkkarte_port_alle env URL=$U CHROME=$CH node tests/werkkarte.mjs port alle
TMO=900 run werkkarte_land_alle env URL=$U CHROME=$CH node tests/werkkarte.mjs land alle
TMO=900 run werkkarte_landgross_alle env URL=$U CHROME=$CH node tests/werkkarte.mjs landgross alle
TMO=600 run werkkarte_kurz_ru env URL=$U CHROME=$CH node tests/werkkarte.mjs kurz ru
TMO=600 run werkkarte_gross_es env URL=$U CHROME=$CH node tests/werkkarte.mjs gross es
echo ALLDONE
