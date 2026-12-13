#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
npm run cloud:db
npm run build --prefix cloud/backend
npm run cloud:build
(cd cloud/backend && exec node dist/index.js) &
cloud=$!
(cd backend && exec node server.js) &
ci=$!
VITE_API_URL=http://127.0.0.1:3000 node_modules/.bin/vite --host 127.0.0.1 --port 3000 --strictPort &
web=$!
trap 'kill "$web" "$ci" "$cloud" 2>/dev/null || true' EXIT
trap 'exit 130' INT TERM
wait -n
