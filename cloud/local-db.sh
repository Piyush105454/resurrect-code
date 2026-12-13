#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/backend"
umask 077
if [ ! -e .env ]; then
  export POSTGRES_PASSWORD="$(openssl rand -hex 32)"
  docker run -d --name resurrect-cloud-db -e POSTGRES_PASSWORD -p 127.0.0.1:55432:5432 -v resurrect-cloud-data:/var/lib/postgresql/data pgvector/pgvector:pg16
  cat > .env <<ENV
DATABASE_URL=postgresql://postgres:${POSTGRES_PASSWORD}@127.0.0.1:55432/postgres
JWT_SECRET=$(openssl rand -hex 48)
FRONTEND_URL=http://127.0.0.1:3000/cloud
GITHUB_CALLBACK_URL=http://127.0.0.1:3000/cloud/api/github/callback
PORT=3001
ENV
elif grep -q '@127.0.0.1:55432/postgres$' .env; then
  docker start resurrect-cloud-db
else
  echo "Existing backend configuration preserved."
  exit 0
fi
for attempt in {1..30}; do
  if docker exec resurrect-cloud-db pg_isready -h 127.0.0.1 -U postgres; then break; fi
  sleep 1
done
docker exec resurrect-cloud-db pg_isready -h 127.0.0.1 -U postgres
if [ ! -e ../../backend/.env ]; then
  if ! docker exec resurrect-cloud-db psql -U postgres -Atc "SELECT 1 FROM pg_database WHERE datname='resurrectci'" | grep -qx 1; then
    docker exec resurrect-cloud-db createdb -U postgres resurrectci
  fi
  sed -n 's|^\(DATABASE_URL=.*@127.0.0.1:55432/\)postgres$|\1resurrectci|p' .env > ../../backend/.env
  cat >> ../../backend/.env <<ENV
JWT_SECRET=$(openssl rand -hex 48)
BIND_HOST=127.0.0.1
GITHUB_REDIRECT_URI=http://127.0.0.1:3000/api/auth/github/callback
ENV
fi
if grep -q '@127.0.0.1:55432/resurrectci$' ../../backend/.env; then
  (cd ../../backend && npm run db:init)
fi
