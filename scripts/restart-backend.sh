#!/usr/bin/env bash
# Restart the local backend (port 8080, profile dev, DB s-erp_central_dev) from THIS repo's backend folder.
#   1) stop the java listening on 8080 and its maven/runner parents (refuses if 8080 is not a backend java)
#   2) start `mvn -B -Pdev spring-boot:run` detached via WMI, log to ~/tools/serp-logs/backend.log
#   3) wait until GET http://127.0.0.1:8080/ returns 200 (default 300s)
# Usage:
#   scripts/restart-backend.sh --dry-run    # show what would be stopped/started, change nothing
#   scripts/restart-backend.sh              # restart
#   scripts/restart-backend.sh --stop       # stop only
# Env: SERP_BACKEND_PORT (8080), SERP_HEALTH_TIMEOUT (300), SERP_LOG_DIR (~/tools/serp-logs)
# Note: only one backend can own 8080. Restarting replaces whatever workspace's backend is running there.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/env.sh"

extra=()
for a in "$@"; do
  case "$a" in
    --dry-run) extra+=(-DryRun) ;;
    --stop) extra+=(-StopOnly) ;;
    *) echo "unknown option: $a" >&2; exit 2 ;;
  esac
done

mkdir -p "$SERP_LOG_DIR"
powershell.exe -NoProfile -ExecutionPolicy Bypass \
  -File "$(cygpath -w "$SERP_ROOT/scripts/lib/restart-backend.ps1")" \
  -BackendDir "$(cygpath -w "$SERP_BACKEND")" \
  -LogFile "$(cygpath -w "$SERP_LOG_DIR/backend.log")" \
  -JavaHome "$JAVA_HOME" \
  -Port "${SERP_BACKEND_PORT:-8080}" \
  -TimeoutSec "${SERP_HEALTH_TIMEOUT:-300}" \
  "${extra[@]}"
