#!/usr/bin/env bash
# 테넌트 생성 통합 테스트. 일회용 PostgreSQL 에 중앙 DB 를 흉내 내고 테스트를 실행한다. 공용 DB 에는 접속하지 않는다.
# 인자: [테스트 이름 패턴] (기본 Tenant*DbTest)
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$ROOT/scripts/lib/throwaway-pg.sh"
MIG="$ROOT/db/migrations"

start_throwaway_pg 54333
export PGCLIENTENCODING=UTF8
PSQL=("$PG_BIN/psql" -h 127.0.0.1 -p 54333 -U spike -d s-erp_central -v ON_ERROR_STOP=1 -q)
"$PG_BIN/createdb" -h 127.0.0.1 -p 54333 -U spike -E UTF8 -T template0 s-erp_central
"${PSQL[@]}" -f "$(cygpath -w "$ROOT/backend/src/main/resources/db/tenant/V1__baseline.sql")" > /dev/null
"${PSQL[@]}" -c "INSERT INTO tb_tenant (tenant_code, tenant_nm, admin_email) VALUES ('T0000000000', 'platform', 'platform@example.com')"
for f in 20261229_1000_create_tenant_db_info 20261229_1400_add_tenant_db_progress; do
  "${PSQL[@]}" -f "$(cygpath -w "$MIG/$f.sql")" > /dev/null
done
# 롤백 후 다시 적용할 수 있어야 한다.
"${PSQL[@]}" -f "$(cygpath -w "$MIG/20261229_1400_add_tenant_db_progress_rollback.sql")" > /dev/null
"${PSQL[@]}" -f "$(cygpath -w "$MIG/20261229_1400_add_tenant_db_progress.sql")" > /dev/null

SERP_TENANT_TEST_URL="jdbc:postgresql://127.0.0.1:54333/s-erp_central" "$ROOT/scripts/test-backend.sh" "${1:-Tenant*DbTest}"
