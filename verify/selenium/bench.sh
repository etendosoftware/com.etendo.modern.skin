#!/bin/bash
# ETP-6564: time the four smoke suites with fixed sleeps (base) and with sleeps that return when the
# application is idle (idle), alternating, from a reset database each time.
# Usage: [SUITES=...] bench.sh <N|Y> <runs> [base|idle]...   (variants default to: base idle)
# Appends to bench.tsv: run, variant, mode, test, seconds, result, sleep asked (s), sleep slept (s).
set -u
DIR=$(cd "$(dirname "$0")" && pwd)
SUITE=~/Dev/Work/etendo_selenium_tests
MODE=$1; RUNS=$2; shift 2
VARIANTS=${*:-base idle}
SUITES=${SUITES:-"sales.TestSalesSuite procurement.TestProcurementSuite masterdata.TestMasterDataSuite financial.TestFinancialSuite"}
psqlq() { PGPASSWORD=tad psql -h localhost -U tad -d etendo_26 -At -c "$1"; }
for r in $(seq 1 "$RUNS"); do
  for v in $VARIANTS; do
    "$DIR/reset.sh" > "$DIR/logs/reset.log" 2>&1
    psqlq "update ad_preference set value='$MODE' where property='ETMSK_Enabled' and visibleat_client_id is null and visibleat_role_id is null and ad_user_id is null;" >/dev/null
    FIXED=false; [ "$v" = base ] && FIXED=true
    for s in $SUITES; do
      out="$DIR/xml/bench-$MODE-$v-$r/${s#*.}"
      mkdir -p "$out"
      (cd "$SUITE" && rm -rf build/test-results/test &&
        JAVA_TOOL_OPTIONS="-Dlog4j.configurationFile=$DIR/log4j2-sleep.xml -Dsleep.fixed=$FIXED" \
        ./gradlew test --tests "com.openbravo.test.integration.erp.testsuites.smoke.$s" \
        > "$DIR/logs/bench-$MODE-$v-$r-${s#*.}.log" 2>&1)
      for d in $(pgrep -f "etendo_selenium_tests/chromedriver"); do pkill -P "$d"; kill "$d"; done
      cp "$SUITE"/build/test-results/test/*.xml "$out/" 2>/dev/null
      python3 - "$r" "$v" "$MODE" "$out" >> "$DIR/bench.tsv" <<'PY'
import glob, re, sys, xml.etree.ElementTree as ET
r, v, mode, d = sys.argv[1:5]
for f in sorted(glob.glob(d + '/*.xml')):
    root = ET.parse(f).getroot()
    out = (root.findtext('system-out') or '')
    asked = slept = 0
    for m in re.finditer(r'Sleep for (\d+) milliseconds(?:, slept (\d+))?', out):
        asked += int(m.group(1)); slept += int(m.group(2) or m.group(1))
    for tc in root.iter('testcase'):
        fl = tc.find('failure') if tc.find('failure') is not None else tc.find('error')
        print('\t'.join([r, v, 'skin' if mode == 'Y' else 'noskin', tc.get('classname').split('.')[-1],
                         tc.get('time') or '', 'PASS' if fl is None else 'FAIL',
                         '%.1f' % (asked / 1000), '%.1f' % (slept / 1000)]))
PY
    done
  done
done
psqlq "update ad_preference set value='Y' where property='ETMSK_Enabled' and visibleat_client_id is null and visibleat_role_id is null and ad_user_id is null;" >/dev/null
