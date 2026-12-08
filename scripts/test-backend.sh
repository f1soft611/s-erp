#!/usr/bin/env bash
# Run backend unit tests (mvn test).
# Usage:
#   scripts/test-backend.sh                              # all tests
#   scripts/test-backend.sh StockLedgerServiceImplTest   # one class
#   scripts/test-backend.sh 'PurchaseReceipt*Test,MaterialLot*Test'
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/env.sh"

args=(-B -f "$SERP_BACKEND/pom.xml" test)
if [ $# -gt 0 ] && [ -n "$1" ]; then
  args+=("-Dtest=$1" -Dsurefire.failIfNoSpecifiedTests=false)
  shift
fi
serp_log "backend test: ${args[*]} $*"
mvn "${args[@]}" "$@"
