#!/usr/bin/env bash
# Show or apply a SQL file to the CENTRAL DB (s-erp_central only). See db/migrations/README.md section 5.
# Usage:
#   scripts/apply-central-migration.sh --check                   # connect and print the target DB name only
#   scripts/apply-central-migration.sh <file.sql>                # SHOW: print the script and target, change nothing
#   scripts/apply-central-migration.sh <file.sql> --confirmed    # APPLY: only after the owner said yes in chat, per file
#   add --force to re-apply a file whose hash is already in db/migrations/APPLIED_CENTRAL.md
# Connection comes from backend/src/main/resources/application-central.properties (git-ignored, created by the owner, never printed).
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/env.sh"

EXPECTED_DB="s-erp_central"
PROPS="$SERP_BACKEND/src/main/resources/application-central.properties"
APPLIED="$SERP_ROOT/db/migrations/APPLIED_CENTRAL.md"
PGJDBC="$(ls "$HOME"/.m2/repository/org/postgresql/postgresql/*/postgresql-*.jar 2>/dev/null | grep -v sources | sort -V | tail -1)"
[ -f "$PROPS" ] || { echo "missing $PROPS (owner must create it; Globals.postgresql.Url/UserName/Password)" >&2; exit 2; }
[ -n "$PGJDBC" ] || { echo "PostgreSQL JDBC jar not found in ~/.m2 (run scripts/build-backend.sh once)" >&2; exit 2; }

run_java() {
  java -cp "$(cygpath -w "$PGJDBC")" "$(cygpath -w "$SERP_ROOT/scripts/lib/ApplySql.java")" \
    "$(cygpath -w "$PROPS")" "$EXPECTED_DB" "$@"
}

file="" confirmed=0 force=0
for a in "$@"; do
  case "$a" in
    --check) run_java --check; exit $? ;;
    --confirmed) confirmed=1 ;;
    --force) force=1 ;;
    -*) echo "unknown option: $a" >&2; exit 2 ;;
    *) file="$a" ;;
  esac
done
[ -n "$file" ] || { sed -n '2,8p' "$0"; exit 2; }
[ -f "$file" ] || { echo "no such file: $file" >&2; exit 2; }
file_abs="$(cd "$(dirname "$file")" && pwd)/$(basename "$file")"
rel="${file_abs#"$SERP_ROOT"/}"
hash="$(sha256sum "$file_abs" | cut -c1-12)"

if [ "$confirmed" -ne 1 ]; then
  echo "=== $rel (sha256 $hash) -> $EXPECTED_DB ==="
  cat "$file_abs"
  echo "=== SHOW only. Ask the owner for THIS file; after a yes in chat run: scripts/apply-central-migration.sh $rel --confirmed ==="
  exit 0
fi

if [ "$force" -ne 1 ] && [ -f "$APPLIED" ] && grep -q "$hash" "$APPLIED"; then
  echo "already applied (hash $hash in db/migrations/APPLIED_CENTRAL.md). Use --force to re-run." >&2
  exit 4
fi

serp_log "applying $rel to $EXPECTED_DB"
run_java "$file_abs"
[ -f "$APPLIED" ] || printf '# 중앙 DB(s-erp_central) 적용 기록\n\n| 일시 | 파일 | DB | sha256(12) | 적용자 |\n|---|---|---|---|---|\n' > "$APPLIED"
printf '| %s | `%s` | %s | %s | %s |\n' "$(date '+%Y-%m-%d %H:%M')" "$rel" "$EXPECTED_DB" "$hash" \
  "$(git -C "$SERP_ROOT" config user.name || echo unknown)" >> "$APPLIED"
serp_log "recorded in db/migrations/APPLIED_CENTRAL.md"
