#!/bin/bash
# Sobe API (:3000), site (:5173) e salas num banco local só para olhar as telas. Uso: subir.sh <pasta dos logs>
# Ligue o Postgres ANTES. O banco (nd_shot) precisa existir: createdb -h localhost -U nd nd_shot
cd "$(dirname "$0")/../.." || exit 1
S=$(realpath "${1:?informe a pasta dos logs}")
export NODE_ENV=development DATABASE_URL="${DEV_DATABASE_URL:-postgres://nd:nd@localhost:5432/nd_shot}"
(cd apps/api && RATE_LIMIT_PER_MINUTE=5000 JWT_SECRET=$(openssl rand -hex 32) CORS_ORIGINS=http://localhost:5173 \
  ADMIN_EMAILS=admin@nd.dev exec pnpm exec tsx src/server.ts) >"$S/api.log" 2>&1 &
echo $! >"$S/api.pid"
(cd apps/web && exec pnpm exec vite --port 5173) >"$S/vite.log" 2>&1 &
echo $! >"$S/vite.pid"
sleep 7
(cd apps/rooms && exec pnpm exec tsx src/main.ts) >"$S/rooms.log" 2>&1 &
echo $! >"$S/rooms.pid"
sleep 3
curl -s -o /dev/null -w 'API: %{http_code}\n' localhost:3000/api/v1/config
