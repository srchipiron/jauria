#!/usr/bin/env bash
# Pasa en local todo lo que mira GitHub: guardia, tipos, base de datos, construcción, recorrido en móvil y banco de ataques.
# Deja la base local limpia al empezar y con los datos de auditoría al acabar. Tarda unos 15 minutos.
# Uso: bash scripts/comprobar-todo.sh [carpeta de los registros]
set -uo pipefail
cd "$(dirname "$0")/.."
R="${1:-$(mktemp -d)}"
mkdir -p "$R"
export PW_CHROMIUM="${PW_CHROMIUM:-/opt/pw-browsers/chromium}"
MAL=0
paso() { # nombre, orden…
  local n="$1"; shift
  if "$@" >"$R/$n.log" 2>&1; then echo "bien  $n"; else echo "MAL   $n → $R/$n.log"; tail -15 "$R/$n.log"; return 1; fi
}
# Solo la app de esta carpeta: ni la de otra copia ni el Studio de Supabase, que también se llama next-server.
parar_app() {
  local p
  for p in $(pgrep -f 'next-server|next start|next dev'); do
    [ "$(readlink "/proc/$p/cwd" 2>/dev/null)" = "$PWD" ] && kill "$p" 2>/dev/null
  done
  for _ in $(seq 1 20); do curl -s -o /dev/null -m 1 http://localhost:3002/entrar || return 0; sleep 0.5; done
  echo "MAL   el puerto 3002 lo tiene otro programa"; exit 1
}

bash scripts/auditoria-preparar.sh --seguir >"$R/preparar.log" 2>&1 || { echo "MAL   preparar → $R/preparar.log"; exit 1; }
parar_app
paso limpiar-base npm run -s db:reset || exit 1
# A la vez lo que no se pisa: la base por un lado; los tipos y la construcción (comparten .next), uno detrás de otro.
paso guardia node .claude/hooks/guardia.test.mjs & A=$!
paso base-de-datos npm run -s test:db & B=$!
(paso tipos npm run -s typecheck && paso construir npm run -s build) & C=$!
for p in $A $B $C; do wait "$p" || MAL=1; done
[ "$MAL" = 0 ] || exit 1

(CRON_SECRET=prueba-local nohup npx next start -p 3002 >"$R/app.log" 2>&1 &)
for _ in $(seq 1 60); do curl -sf -o /dev/null http://localhost:3002/entrar && break; sleep 1; done
paso recorrido env E2E_BASE_URL=http://localhost:3002 npm run -s test:e2e -- --trace off --reporter=line || MAL=1
paso limpiar-otra-vez npm run -s db:reset || exit 1
paso datos-de-auditoria bash -c 'docker exec -i supabase_db_jauria psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q < scripts/auditoria.sql' || exit 1
paso ataques npm run -s test:ataques -- --reporter=line || MAL=1
grep -hE "^ +[0-9]+ (passed|failed|flaky|skipped)|^Files=" "$R"/{base-de-datos,recorrido,ataques}.log
echo "Registros: $R"
exit "$MAL"
