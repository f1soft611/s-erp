#!/usr/bin/env bash
# 일회용 로컬 DB에 테넌트 SQL(V1 → 테넌트 1건 → V2…)을 적용해 확인한다. 공용 DB에는 접속하지 않는다.
# 필요: PostgreSQL 18 도구, JDK 8(JDK8_HOME), Maven. 앱이 Java 8로 도는지 함께 확인하려고 JDK 8로 실행한다.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$ROOT/scripts/lib/env.sh"
source "$ROOT/scripts/lib/throwaway-pg.sh"
JDK8="${JDK8_HOME:-$(ls -d '/c/Program Files/Java'/jdk1.8* | tail -1)}"
SQL_DIR="$ROOT/backend/src/main/resources/db/tenant"

start_throwaway_pg 54331
mkdir -p "$PGWORK/classes"
mvn -q -B -f "$(cygpath -w "$SERP_BACKEND/pom.xml")" dependency:build-classpath -Dmdep.outputFile="$(cygpath -w "$PGWORK/cp.txt")" > "$PGWORK/mvn.log" 2>&1 || { cat "$PGWORK/mvn.log"; exit 1; }
CP="$(cygpath -w "$PGWORK/classes");$(cat "$PGWORK/cp.txt")"
"$JDK8/bin/javac" -encoding UTF-8 -cp "$CP" -d "$(cygpath -w "$PGWORK/classes")" "$(cygpath -w "$ROOT/scripts/lib/TenantSqlRunner.java")"

PSQL=("$PG_BIN/psql" -h 127.0.0.1 -p 54331 -U spike -d tenant -v ON_ERROR_STOP=1)
"$PG_BIN/createdb" -h 127.0.0.1 -p 54331 -U spike tenant
migrate() {
  "$JDK8/bin/java" -Dfile.encoding=UTF-8 -cp "$CP" TenantSqlRunner jdbc:postgresql://127.0.0.1:54331/tenant "$(cygpath -w "$SQL_DIR")" "$@" > "$PGWORK/flyway.log" 2>&1 \
    || { grep -v '^\s*at ' "$PGWORK/flyway.log" | tail -20; exit 1; }
  grep executed= "$PGWORK/flyway.log"
}
migrate 1
"${PSQL[@]}" -q -c "INSERT INTO tb_tenant (tenant_id, tenant_code, tenant_nm, admin_email) OVERRIDING SYSTEM VALUE VALUES (7, 'T1234567890', 'verify', 'verify@example.com')"
migrate
"${PSQL[@]}" -Atc "SELECT 'tables=' || count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name <> 'flyway_schema_history'"
ls "$SQL_DIR"/V2__*.sql > /dev/null 2>&1 || { echo "FAIL: V2 seed file is missing"; exit 1; }
if true; then
  "${PSQL[@]}" -At -f "$(cygpath -w "$ROOT/scripts/lib/verify-tenant-seed.sql")"
fi
echo "OK: tenant SQL applied"
