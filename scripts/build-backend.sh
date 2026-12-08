#!/usr/bin/env bash
# Compile and package the backend without running tests.
# Usage: scripts/build-backend.sh [extra mvn args...]
#   e.g. scripts/build-backend.sh -o        (offline)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/env.sh"

serp_log "backend build: $SERP_BACKEND"
mvn -B -q -f "$SERP_BACKEND/pom.xml" -Pdev -DskipTests package "$@"
serp_log "backend build OK"
