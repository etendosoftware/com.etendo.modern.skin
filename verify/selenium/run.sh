#!/bin/bash
# ETP-6564: run Selenium test classes one at a time with the skin off or on, and summarise each.
# Usage: run.sh <N|Y> <package under testsuites.smoke> <TestClass>...
# Appends one line per test to results.tsv: date, mode, test, seconds, result, first failure line.
set -u
DIR=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$DIR/logs" "$DIR/xml"
SUITE=~/Dev/Work/etendo_selenium_tests
MODE=$1; PKG=$2; shift 2
psqlq() { PGPASSWORD=tad psql -h localhost -U tad -d etendo_26 -At -c "$1"; }
psqlq "update ad_preference set value='$MODE' where property='ETMSK_Enabled' and visibleat_client_id is null and visibleat_role_id is null and ad_user_id is null;" >/dev/null
cd "$SUITE" || exit 1
for t in "$@"; do
  rm -rf build/test-results/test
  ./gradlew test --tests "com.openbravo.test.integration.erp.testsuites.smoke.$PKG.$t" > "$DIR/logs/$t-$MODE.log" 2>&1
  # The suite leaves passing sessions open: close every browser it started.
  for d in $(pgrep -f "etendo_selenium_tests/chromedriver"); do pkill -P "$d"; kill "$d"; done
  mkdir -p "$DIR/xml/$t-$MODE" && cp build/test-results/test/*.xml "$DIR/xml/$t-$MODE/" 2>/dev/null
  python3 - "$MODE" "$t" "$DIR/xml/$t-$MODE" >> "$DIR/results.tsv" <<'EOF'
import glob, sys, datetime, xml.etree.ElementTree as ET
mode, test, d = sys.argv[1:4]
rows = []
for f in glob.glob(d + '/*.xml'):
    for tc in ET.parse(f).getroot().iter('testcase'):
        fl = tc.find('failure')
        if fl is None:
            fl = tc.find('error')
        msg = '' if fl is None else ((fl.get('message') or '').splitlines() or [''])[0][:160]
        where = '' if fl is None else next((l.strip() for l in (fl.text or '').splitlines() if 'Test.java' in l), '')
        rows.append('\t'.join([datetime.datetime.now().strftime('%H:%M'), 'skin' if mode == 'Y' else 'noskin', test,
                               tc.get('time') or '', 'PASS' if fl is None else 'FAIL', (msg + ' ' + where).strip()]))
print('\n'.join(rows) if rows else '\t'.join(['', mode, test, '', 'NORESULT', 'see logs']))
EOF
done
# Leave the instance as users expect it.
psqlq "update ad_preference set value='Y' where property='ETMSK_Enabled' and visibleat_client_id is null and visibleat_role_id is null and ad_user_id is null;" >/dev/null
