#!/bin/bash
# ETP-6564: make the Selenium smoke tests re-runnable on the local etendo_26 database.
#   reset.sh mark [timestamp]   remember a point in time (default: now)
#   reset.sh                    delete every row created after the mark, in every table
# Business triggers are disabled while deleting (completed documents refuse deletion otherwise);
# foreign keys stay on, so rows are deleted in passes until nothing more can go. Tomcat is stopped
# meanwhile because disabling a trigger needs the table to itself. The skin preferences are not
# touched: they were created long before any mark.
set -u
DIR=$(cd "$(dirname "$0")" && pwd)
TOMCAT=~/Downloads/apache-tomcat-8.5.99
psqlq() { PGPASSWORD=tad psql -h localhost -U tad -d etendo_26 -v ON_ERROR_STOP=1 -At "$@"; }

if [ "${1:-}" = "mark" ]; then
  psqlq -c "select coalesce(nullif('${2:-}', '')::timestamp, now()::timestamp)" > "$DIR/mark.txt"
  echo "mark: $(cat "$DIR/mark.txt")"
  exit 0
fi
[ -s "$DIR/mark.txt" ] || { echo "no mark: run 'reset.sh mark' first"; exit 1; }
MARK=$(cat "$DIR/mark.txt")
echo "deleting rows created after $MARK"

$TOMCAT/bin/shutdown.sh >/dev/null 2>&1
for i in $(seq 1 20); do pgrep -f org.apache.catalina >/dev/null || break; sleep 2; done
pkill -f org.apache.catalina; sleep 2

psqlq <<SQL
DO \$\$
DECLARE
  t text;
  n bigint;
  total bigint;
  pass int := 0;
  touched text[] := '{}';
BEGIN
  -- Only tables with rows to delete are touched.
  FOR t IN SELECT c.table_name FROM information_schema.columns c
           JOIN information_schema.tables tb ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name
           WHERE c.table_schema = 'public' AND c.column_name = 'created' AND tb.table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE created > %L', t, '$MARK') INTO n;
    IF n > 0 THEN
      touched := touched || t;
      EXECUTE format('ALTER TABLE %I DISABLE TRIGGER USER', t);
    END IF;
  END LOOP;
  LOOP
    pass := pass + 1;
    total := 0;
    FOREACH t IN ARRAY touched LOOP
      BEGIN
        EXECUTE format('DELETE FROM %I WHERE created > %L', t, '$MARK');
        GET DIAGNOSTICS n = ROW_COUNT;
        total := total + n;
      EXCEPTION WHEN foreign_key_violation THEN
        NULL; -- a row created later still points here: the next pass gets it
      END;
    END LOOP;
    RAISE NOTICE 'pass %: % rows', pass, total;
    EXIT WHEN total = 0 OR pass >= 15;
  END LOOP;
  FOREACH t IN ARRAY touched LOOP
    EXECUTE format('ALTER TABLE %I ENABLE TRIGGER USER', t);
  END LOOP;
  FOREACH t IN ARRAY touched LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE created > %L', t, '$MARK') INTO n;
    IF n > 0 THEN
      RAISE NOTICE 'left in %: %', t, n;
    END IF;
  END LOOP;
END
\$\$;
SQL
rc=$?

$TOMCAT/bin/startup.sh >/dev/null 2>&1
for i in $(seq 1 100); do
  c=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/etendo/security/Login)
  [ "$c" = 200 ] && break; sleep 3
done
echo "sql exit=$rc, login http=$c"
