#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
npm run cloud:db
npm run build --prefix cloud/backend
node cloud/build.mjs --assets
(cd cloud/backend && exec node dist/index.js) &
cloud=$!
(cd backend && exec node server.js) &
ci=$!
(cd cloud/frontend && exec node_modules/.bin/vite --host 0.0.0.0 --port 3000 --strictPort) &
web=$!
trap 'kill "$web" "$ci" "$cloud" 2>/dev/null || true' EXIT
trap 'exit 130' INT TERM
wait -n
