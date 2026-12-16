#!/usr/bin/env bash
# Run frontend Vitest tests once (jsdom). Sets NODE_OPTIONS=--no-experimental-webstorage for Node 26.
# Usage:
#   scripts/test-frontend.sh                                   # all tests
#   scripts/test-frontend.sh tests/purchase-receipt-create.test.tsx tests/location-picker.test.tsx
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/env.sh"

cd "$SERP_FRONTEND"   # vitest resolves its config and test paths from the frontend folder
serp_log "frontend test: ${*:-all}"
npm run build --workspace @f1soft/f1-grid
npx vitest run "$@"
