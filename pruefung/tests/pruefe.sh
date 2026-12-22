#!/bin/bash
# Auswertung der Logs von alle.sh (seit 0.59): bash tests/pruefe.sh <V>   zeigt jeden roten Lauf und am Ende die Zählung.
# Regeln wie oben in alle.sh: Log endet mit "exit 0", kein NOT FOUND, PAGEERROR oder FEHLER, "missing []" und "errors []".
V=${1:-neu}
ok=0; rot=0; laeuft=
for f in /tmp/t/log${V}_*.txt; do
  [ -e "$f" ] || continue
  n=${f#/tmp/t/log${V}_}; n=${n%.txt}; st=OK
  tail -1 "$f" | grep -q '^exit ' || { laeuft="$laeuft $n"; continue; }
  tail -1 "$f" | grep -q '^exit 0$' || st=ROT
  grep -qE 'NOT FOUND|PAGEERROR|FEHLER' "$f" && st=ROT
  grep -E 'missing \[' "$f" | grep -vq 'missing \[\]' && st=ROT
  grep -E 'errors \[' "$f" | grep -vq 'errors \[\]' && st=ROT
  if [ $st = OK ]; then ok=$((ok+1)); else rot=$((rot+1)); echo "ROT $n  ($(grep -m2 -E 'FEHLER|PAGEERROR|NOT FOUND' "$f" | cut -c1-160 | tr '\n' ' ') $(tail -1 "$f"))"; fi
done
echo "Grün: $ok  Rot: $rot${laeuft:+  Läuft noch:$laeuft}"
