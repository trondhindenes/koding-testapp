#!/usr/bin/env bash
# Runs `npm run test:e2e` on free ports. When whamming is installed it claims the ports (so other
# sessions on this machine don't collide) and releases them on exit; otherwise the default ports
# (3100 and 4173) are used, or E2E_BACKEND_PORT / E2E_FRONTEND_PORT if you set them.
#
# Usage: npm run test:e2e:local [-- playwright args]

set -euo pipefail
cd "$(dirname "$0")/.."

if command -v whamming >/dev/null 2>&1; then
  trap 'whamming port release --all' EXIT
  E2E_BACKEND_PORT="$(whamming port claim --prefer 3100)"
  E2E_FRONTEND_PORT="$(whamming port claim --prefer 4173)"
  export E2E_BACKEND_PORT E2E_FRONTEND_PORT
fi

npm run test:e2e -- "$@"
