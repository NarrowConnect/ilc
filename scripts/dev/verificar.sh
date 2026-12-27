#!/bin/bash
# Todas as verificações de antes do commit, ao mesmo tempo. Zero em todas = pode seguir.
# Precisa do Postgres local e dos pacotes já construídos (pnpm -r build).
cd "$(dirname "$0")/../.." || exit 1
export NO_COLOR=1 TEST_DATABASE_URL="${TEST_DATABASE_URL:-postgres://nd:nd@localhost:5432/nd_test}"
L=$(mktemp -d)
run() {
  n=$1
  shift
  "$@" >"$L/$n" 2>&1
  echo "$n $?" >>"$L/rc"
}
run types pnpm typecheck &
run lint pnpm lint &
run build pnpm --filter @nd/web build &
for p in shared core api web worker rooms db; do run "t-$p" pnpm --filter "@nd/$p" test & done
run fmt pnpm exec prettier --check . &
wait
sort "$L/rc"
grep -hE "^ *Tests|FAIL|\[warn\]| error " "$L"/*
echo "Saídas completas em $L"
! grep -qv ' 0$' "$L/rc"
