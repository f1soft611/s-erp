#!/usr/bin/env bash
# dump-tenant-source.sh 검증: 일회용 로컬 DB를 띄워 덤프 결과를 확인하고 종료한다. 공용 DB에는 접속하지 않는다.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$ROOT/scripts/lib/throwaway-pg.sh"
start_throwaway_pg 54330

OUT="$PGWORK/out"
mkdir -p "$OUT"
SEED_TABLES="tb_module tb_menu tb_permission tb_menu_permission tb_role tb_role_menu_permission tb_common_code_group tb_common_code_item tb_system_policy tb_board_type ids"
"$PG_BIN/createdb" -h 127.0.0.1 -p 54330 -U spike source
{
  for t in $SEED_TABLES; do
    echo "CREATE TABLE $t (id bigserial PRIMARY KEY, nm text);"
    echo "INSERT INTO $t (nm) VALUES ('seed_$t');"
  done
  for t in tb_user tb_menu_bak_20261208 migration_20261215_doc_initial_backup tb_system_tenant_db flyway_schema_history; do
    echo "CREATE TABLE $t (id bigserial PRIMARY KEY, nm text);"
    echo "INSERT INTO $t (nm) VALUES ('private_$t');"
  done
} | "$PG_BIN/psql" -h 127.0.0.1 -p 54330 -U spike -d source -q -v ON_ERROR_STOP=1

run_dump() {
  SERP_DUMP_BASELINE="$OUT/V1__baseline.sql" SERP_DUMP_DATA="$OUT/seed-data.sql" PGPASSWORD=unused \
    "$ROOT/scripts/dump-tenant-source.sh" 127.0.0.1 "$1" spike source
}
fail() { echo "FAIL: $*"; exit 1; }

run_dump 54330 > "$OUT/run.log" 2>&1 || { cat "$OUT/run.log"; fail "dump failed"; }
grep -q '^\\' "$OUT/V1__baseline.sql" && fail "psql meta command left in baseline"
grep -qE '_bak_|_backup|tb_system_tenant_db|flyway_schema_history' "$OUT/V1__baseline.sql" && fail "excluded table in baseline"
grep -q 'CREATE TABLE public.tb_user' "$OUT/V1__baseline.sql" || fail "tb_user structure missing"
grep -q 'private_' "$OUT/V1__baseline.sql" "$OUT/seed-data.sql" && fail "non-seed data dumped"
for t in $SEED_TABLES; do grep -q "seed_$t" "$OUT/seed-data.sql" || fail "seed data missing: $t"; done

"$PG_BIN/createdb" -h 127.0.0.1 -p 54330 -U spike target
"$PG_BIN/psql" -h 127.0.0.1 -p 54330 -U spike -d target -q -v ON_ERROR_STOP=1 -f "$(cygpath -w "$OUT/V1__baseline.sql")" > /dev/null || fail "baseline does not apply"

echo keep > "$OUT/V1__baseline.sql"
run_dump 1 > "$OUT/run2.log" 2>&1 && fail "dump against a closed port succeeded"
[ "$(cat "$OUT/V1__baseline.sql")" = keep ] || fail "existing file overwritten by a failed dump"
echo "OK: tenant dump checks passed"
