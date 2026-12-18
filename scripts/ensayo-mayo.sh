#!/usr/bin/env bash
# Ensayo de mayo de 2027 (SOLO en local): la base de datos y la app creen que es otro día (por defecto el 15/06/2027,
# con Viento Sur sin pagar y ya cortado) y se pasa e2e/ensayo/mayo.spec.ts. Al acabar, todo vuelve a hoy.
#   bash scripts/ensayo-mayo.sh             → ensayo completo
#   bash scripts/ensayo-mayo.sh 2027-05-10  → otro día (en el mes de margen); el ensayo espera el corte: mirar a mano
#   bash scripts/ensayo-mayo.sh --dejar     → deja la app en ese día para mirarla a mano (luego: --volver)
#   bash scripts/ensayo-mayo.sh --volver    → todo a hoy
set -uo pipefail
cd "$(dirname "$0")/.."

DIA="2027-06-15"
MODO="ensayo"
for a in "$@"; do
  case "$a" in
    --dejar) MODO="dejar" ;;
    --volver) MODO="volver" ;;
    20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]) DIA="$a" ;;
    *) echo "No entiendo «$a»"; exit 1 ;;
  esac
done

URL=$(grep '^NEXT_PUBLIC_SUPABASE_URL=' .env.local | cut -d= -f2-)
if [[ ! "$URL" =~ ^http://(127\.0\.0\.1|localhost) ]]; then
  echo "El ensayo de mayo solo va contra la base local (.env.local apunta a $URL)."
  exit 1
fi

sql() { docker exec -i supabase_db_jauria psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q -c "$1"; }
parar_app() { pkill -f "next dev -p 3002" 2>/dev/null; pkill -f "next-server" 2>/dev/null; sleep 2; }
arrancar_app() {
  parar_app
  env "$@" JAURIA_DGT_FICHEROS=e2e/datos/dgt JAURIA_GASOLINERAS_FICHERO=e2e/datos/gasolineras/estaciones.json JAURIA_ALTURAS_FICHERO=e2e/datos/alturas.json setsid npm run dev > /tmp/ensayo-app.log 2>&1 < /dev/null &
  for _ in $(seq 1 90); do curl -s -o /dev/null --max-time 5 http://localhost:3002/entrar && return 0; sleep 2; done
  echo "La app no arranca: mira /tmp/ensayo-app.log"; return 1
}
volver() {
  sql "alter database postgres reset jauria.hoy"
  docker restart supabase_rest_jauria > /dev/null
  arrancar_app
  echo "Todo de vuelta a hoy."
}

if [ "$MODO" = "volver" ]; then volver; exit $?; fi

echo "La base y la app creen que es el $DIA…"
sql "alter database postgres set jauria.hoy = '$DIA'"
# La API guarda sus conexiones abiertas: se reinicia para que lean el día nuevo.
docker restart supabase_rest_jauria > /dev/null
arrancar_app JAURIA_HOY="$DIA" || { volver; exit 1; }

if [ "$MODO" = "dejar" ]; then
  echo "Listo: http://localhost:3002 está en el $DIA. Para volver: bash scripts/ensayo-mayo.sh --volver"
  exit 0
fi

JAURIA_HOY="$DIA" npx playwright test -c e2e/ensayo/playwright.config.ts
resultado=$?
volver
exit $resultado
