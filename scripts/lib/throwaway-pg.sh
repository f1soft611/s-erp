# 검증용 일회용 PostgreSQL. source 해서 쓴다. start_throwaway_pg <port> → PGWORK, PG_BIN 설정, 종료 시 서버와 폴더 삭제.
PG_BIN="${PG_BIN:-/c/Program Files/PostgreSQL/18/bin}"

start_throwaway_pg() {
  PGWORK="$(mktemp -d)"
  "$PG_BIN/initdb" -D "$(cygpath -w "$PGWORK/data")" -U spike -A trust -E UTF8 --locale=C > "$PGWORK/initdb.log" 2>&1
  "$PG_BIN/pg_ctl" -D "$(cygpath -w "$PGWORK/data")" -o "-p $1 -c listen_addresses=127.0.0.1" -l "$(cygpath -w "$PGWORK/pg.log")" -w start > "$PGWORK/ctl.log" 2>&1
  trap stop_throwaway_pg EXIT
}

stop_throwaway_pg() {
  "$PG_BIN/pg_ctl" -D "$(cygpath -w "$PGWORK/data")" -m fast stop > /dev/null 2>&1 || true
  rm -rf "$PGWORK"
}
