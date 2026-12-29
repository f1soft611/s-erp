#!/usr/bin/env bash
# db/tenant-source/seed-data.sql(오너 덤프)을 일회용 로컬 DB에 올려 V2__seed_common.sql 을 만든다.
# 인자: [출력 파일] (기본 backend/src/main/resources/db/tenant/V2__seed_common.sql)
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$ROOT/scripts/lib/throwaway-pg.sh"
SQL_DIR="$ROOT/backend/src/main/resources/db/tenant"
DATA="$ROOT/db/tenant-source/seed-data.sql"
OUT="${1:-$SQL_DIR/V2__seed_common.sql}"
[ -f "$DATA" ] || { echo "덤프 파일이 없습니다: $DATA (scripts/dump-tenant-source.sh 를 먼저 실행)" >&2; exit 2; }

start_throwaway_pg 54332
export PGCLIENTENCODING=UTF8
PSQL=("$PG_BIN/psql" -h 127.0.0.1 -p 54332 -U spike -d source -v ON_ERROR_STOP=1 -q)
"$PG_BIN/createdb" -h 127.0.0.1 -p 54332 -U spike source
"${PSQL[@]}" -f "$(cygpath -w "$SQL_DIR/V1__baseline.sql")" > /dev/null
# 설정 테이블만 있으므로 FK 검사를 끄고 올린다(임시 DB).
PGOPTIONS='-c session_replication_role=replica' "${PSQL[@]}" -f "$(cygpath -w "$DATA")" > /dev/null
"${PSQL[@]}" -At -f "$(cygpath -w "$ROOT/scripts/lib/build-tenant-seed.sql")" | tr -d '\r' > "$PGWORK/seed.sql"
mv "$PGWORK/seed.sql" "$OUT"
echo "seed: $OUT ($(grep -c '' "$OUT") lines)"
