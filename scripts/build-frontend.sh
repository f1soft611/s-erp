#!/usr/bin/env bash
# Type-check and build the frontend (npm run build = tsc -b && vite build).
# Usage: scripts/build-frontend.sh [--rules]   (--rules also runs npm run ci:rules)
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/env.sh"

serp_log "frontend build: $SERP_FRONTEND"
npm --prefix "$SERP_FRONTEND" run build
if [ "${1:-}" = "--rules" ]; then
  npm --prefix "$SERP_FRONTEND" run ci:rules
fi
serp_log "frontend build OK"
