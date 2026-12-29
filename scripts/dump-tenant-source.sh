#!/usr/bin/env bash
# 테넌트 DB SQL의 원본을 중앙 DB에서 뽑는다. 오너가 직접 실행한다(읽기만 한다).
# 사용법 (Git Bash):  scripts/dump-tenant-source.sh <host> <port> <user> [db=s-erp_central]
# 결과: backend/src/main/resources/db/tenant/V1__baseline.sql (구조)
#       db/tenant-source/seed-data.sql (설정 테이블 데이터, Git 제외)
# 비밀번호는 실행 중 한 번 입력받고 저장하지 않는다. 실패하면 기존 파일을 바꾸지 않는다.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PG_BIN="${PG_BIN:-/c/Program Files/PostgreSQL/18/bin}"

if [ $# -lt 3 ]; then
  echo "usage: scripts/dump-tenant-source.sh <host> <port> <user> [db]" >&2
  exit 2
fi
HOST="$1"; PORT="$2"; DBUSER="$3"; DB="${4:-s-erp_central}"
BASELINE="${SERP_DUMP_BASELINE:-$ROOT/backend/src/main/resources/db/tenant/V1__baseline.sql}"
DATA="${SERP_DUMP_DATA:-$ROOT/db/tenant-source/seed-data.sql}"
SEED_TABLES="tb_module tb_menu tb_permission tb_menu_permission tb_role tb_role_menu_permission tb_common_code_group tb_common_code_item tb_system_policy tb_board_type ids"

if [ -z "${PGPASSWORD:-}" ]; then
  read -r -s -p "DB password: " PGPASSWORD || { echo '비밀번호를 입력받지 못했습니다. Git Bash 창에서 직접 실행하세요.' >&2; exit 2; }
  echo
fi
export PGPASSWORD

mkdir -p "$(dirname "$BASELINE")" "$(dirname "$DATA")"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

common=(-h "$HOST" -p "$PORT" -U "$DBUSER" -d "$DB" -w --encoding=UTF8 --no-owner --no-privileges)
tables=()
for t in $SEED_TABLES; do tables+=(-t "public.$t"); done

"$PG_BIN/pg_dump" "${common[@]}" --schema-only --schema=public \
  -T 'public.*_bak_*' -T 'public.migration_*_backup*' -T 'public.tb_system_tenant_db*' -T 'public.flyway_schema_history*' \
  -f "$(cygpath -w "$TMP/baseline.sql")"
"$PG_BIN/pg_dump" "${common[@]}" --data-only --column-inserts --strict-names "${tables[@]}" \
  -f "$(cygpath -w "$TMP/data.sql")"

# psql 전용 명령(\restrict)은 JDBC로 실행할 수 없어 지운다. public 스키마는 새 DB에 이미 있다.
sed -e '/^\\\(un\)\?restrict /d' -e '/^CREATE SCHEMA public;/d' -e '/^COMMENT ON SCHEMA public /d' "$TMP/baseline.sql" > "$TMP/baseline.clean.sql"
sed -e '/^\\\(un\)\?restrict /d' "$TMP/data.sql" > "$TMP/data.clean.sql"

mv "$TMP/baseline.clean.sql" "$BASELINE"
mv "$TMP/data.clean.sql" "$DATA"
echo "baseline: $BASELINE ($(grep -c '^CREATE TABLE' "$BASELINE") tables)"
echo "seed data: $DATA"
