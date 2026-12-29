#!/usr/bin/env bash
# 테넌트 DB 라우팅 확인. 일회용 PostgreSQL 위에 앱을 띄우고 HTTP 로 생성·로그인·저장·차단을 확인한다.
# 공용 DB 에는 접속하지 않는다(접속 설정을 모두 실행 인자로 덮는다).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$ROOT/scripts/lib/env.sh"
source "$ROOT/scripts/lib/throwaway-pg.sh"
MIG="$ROOT/db/migrations"
DB_PORT=54334
APP_PORT=18099
URL="jdbc:postgresql://127.0.0.1:$DB_PORT"

start_throwaway_pg $DB_PORT
export PGCLIENTENCODING=UTF8
PG=(-h 127.0.0.1 -p $DB_PORT -U spike)
"$PG_BIN/createdb" "${PG[@]}" -E UTF8 -T template0 serp_t0000000000
SERP_SMOKE_SEED_URL="$URL/s-erp_central" "$ROOT/scripts/test-backend.sh" TenantSmokeSeedDbTest > "$PGWORK/seed.log" 2>&1 \
  || { tail -40 "$PGWORK/seed.log"; exit 1; }
"$PG_BIN/psql" "${PG[@]}" -d postgres -v ON_ERROR_STOP=1 -q -c 'ALTER DATABASE serp_t0000000000 RENAME TO "s-erp_central"'
# 플랫폼 테넌트를 번호 1로 직접 넣었으므로 시퀀스를 맞춘다.
"$PG_BIN/psql" "${PG[@]}" -d s-erp_central -v ON_ERROR_STOP=1 -q -c "SELECT setval(pg_get_serial_sequence('tb_tenant','tenant_id'), 1)" > /dev/null
for f in 20261228_1500_seed_tenant_management_menu 20261229_1000_create_tenant_db_info 20261229_1400_add_tenant_db_progress; do
  "$PG_BIN/psql" "${PG[@]}" -d s-erp_central -v ON_ERROR_STOP=1 -q -f "$(cygpath -w "$MIG/$f.sql")" > /dev/null
done

mvn -q -B -f "$(cygpath -w "$ROOT/backend/pom.xml")" compile dependency:build-classpath \
  -Dmdep.outputFile="$(cygpath -w "$PGWORK/cp.txt")" > "$PGWORK/build.log" 2>&1 || { tail -40 "$PGWORK/build.log"; exit 1; }
printf -- '-cp "%s;%s"\n' "$(cygpath -m "$ROOT/backend/target/classes")" "$(sed 's@\\@/@g' "$PGWORK/cp.txt")" > "$PGWORK/java.args"

"$JAVA_HOME/bin/java" "@$(cygpath -w "$PGWORK/java.args")" -Dfile.encoding=UTF-8 egovframework.EgovBootApplication \
  --spring.profiles.active=smoke --server.port=$APP_PORT --Globals.DbType=postgresql \
  --Globals.postgresql.DriverClassName=org.postgresql.Driver --Globals.postgresql.Url="$URL/s-erp_central" \
  --Globals.postgresql.UserName=spike --Globals.postgresql.Password= \
  --spring.mail.host=127.0.0.1 --spring.mail.port=2525 \
  --Globals.Tenant.PlatformAdminPassword=platform-test-only --logging.level.root=WARN \
  --WEB_PUSH_TENANT_POLL_INTERVAL_MS=2000 > "$PGWORK/app.log" 2>&1 &
APP=$!
trap 'kill $APP 2>/dev/null || true; stop_throwaway_pg' EXIT
for _ in $(seq 90); do
  curl -s -o /dev/null "http://127.0.0.1:$APP_PORT/" && break
  kill -0 $APP 2>/dev/null || { tail -40 "$PGWORK/app.log"; exit 1; }
  sleep 2
done

PSQL="$(cygpath -w "$PG_BIN/psql.exe")" node "$(cygpath -w "$ROOT/scripts/lib/smoke-tenant-routing.mjs")" \
  "http://127.0.0.1:$APP_PORT" $DB_PORT || { grep -E "ERROR|Caused by" "$PGWORK/app.log" | head -20; exit 1; }
