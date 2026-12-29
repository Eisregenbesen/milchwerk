#!/usr/bin/env bash
# Beide freigegebenen lokalen Einzeldateien in getrennten Verzeichnissen per HTTP starten.
# Aufruf aus milchwerk mit D, ALT und NEU wie in der README beschrieben.
set -eu
: "${D:?Zielverzeichnis angeben}" "${ALT:?URL der alten Fassung}" "${NEU:?URL der neuen Fassung}"
mkdir -p "$D"
export ALLTAG=1
if [ -n "${PROBE42:-}" ]; then export FILIALEN41=1; fi
unset ZWISCHENSTAND REISE MATRIX SUPERMARKT PRUEFEN HITZEPROBE NACHLAUF SCHULPROBE BESUCH BON42 STAU42
spiele() {
  local ordner="$1"
  shift
  env AUSGABE="$D/$ordner" "$@" node tests/schichtbilanz.mjs
}
matrix() {
  local ordner="$1" anzahl="$2" start="$3" filter="$4"
  shift 4
  spiele "$ordner" MATRIX=1 ZUG=1 N="$anzahl" START="$start" FILTER="$filter" "$@"
}
for v in alt neu; do
  export URL="$ALT" PRUEFEN=''
  if [ "$v" = neu ]; then export URL="$NEU" PRUEFEN=1; fi
  spiele "${v}lernen" REISE=lernen SAAT=440377 BISMINUS=1
  spiele "${v}langsam" REISE=langsam SAAT=605477 BISMINUS=1
  spiele "${v}normal" REISE=normal SAAT=310021 BISMINUS=1
  spiele "${v}risiko" REISE=risiko SAAT=632017 BISMINUS=1
  if [ -n "${FILIALEN41:-}" ]; then
    for h in 24 8; do spiele "${v}normal$h" REISE=normal SAAT=310021 BISMINUS=1 BESUCH="$h"; done
    matrix "${v}klasse" 100 750 '^markt-klasse-(team|hand)$' SUPERMARKT=1 SCHULPROBE=1
    matrix "${v}extra" 15 910 '^markt-klasse-(schule|passiv|kniffelig)$' SUPERMARKT=1 SCHULPROBE=1
    if [ -n "${PROBE42:-}" ]; then
      matrix "${v}neuwerte" 120 1250 '^markt-klasse-hand$' SUPERMARKT=1 SCHULPROBE=1
    fi
  fi
  for lauf in serie kontrolle abschluss; do
    case "$lauf" in
      serie) saat=782501 ;;
      kontrolle) saat=983769 ;;
      abschluss) saat=1207943 ;;
    esac
    parameter=(ZWISCHENSTAND="$D/altlernen/dorf-stadt.json" REISE=langsam SAAT="$saat" SUPERMARKT=1)
    spiele "$v$lauf" "${parameter[@]}"
    if [ "$lauf" = serie ]; then spiele "$v${lauf}weiter" "${parameter[@]}" NACHLAUF=2; fi
    if [ "$lauf" = kontrolle ] && { [ "$v" = neu ] || [ -n "${FILIALEN41:-}" ]; }; then spiele "$v${lauf}weiter" "${parameter[@]}" NACHLAUF=0; fi
  done
  matrix "$v" 8 0 '^(ersterTag-(einstieg|normal|flink)|(hof|dorf|markt|bio|gross|feinkost|bahnhof)-(einstieg|normal|flink|leitung|karte-hitze|karte-markt\+schule))$'
  matrix "${v}probe" 24 100 '^markt-(hand|gezielt)$' SUPERMARKT=1
  matrix "${v}sonder" 10 200 '^markt-(?!hand$|gezielt$|dispo-)' SUPERMARKT=1
  matrix "${v}team" 10 300 '^markt-dispo-' SUPERMARKT=1
  matrix "${v}hitze" 30 400 '^markt-(dispo-(hitze|ruhig|schule\+hitze)|langsam-hitze|hand)$' SUPERMARKT=1
  matrix "${v}blind" 30 510 '^markt-hitze-(ohne|team|schule)$' SUPERMARKT=1 HITZEPROBE=1
  matrix "${v}tempo" 10 610 '^markt-hitze-(kniffelig|passiv|flink|normal)$' SUPERMARKT=1 HITZEPROBE=1
done
cmp "$D/altlernen/dorf-stadt.json" "$D/neulernen/dorf-stadt.json"
AUSGABE="$D" node tests/bilanz40.mjs
spiele wieder MATRIX=1 KARTENWIEDERHOLUNG=1 HITZE40=1
for h in 0 1; do
  spiele . MATRIX=1 SUPERMARKT=1 BON40=1 HOCH="$h"
  BILDER="$D" HOCH="$h" node tests/marktKasse39.mjs
done
