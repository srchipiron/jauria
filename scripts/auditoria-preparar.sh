#!/usr/bin/env bash
# Deja lista la copia local para una auditoría por roles: Docker, la base de datos de Jauría con el club y el grupo de
# prueba, `.env.local`, la app construida y arrancada en http://localhost:3002. Se puede lanzar las veces que haga falta.
# Uso: bash scripts/auditoria-preparar.sh            (lo deja todo de cero)
#      bash scripts/auditoria-preparar.sh --seguir   (solo levanta lo que se haya caído, sin borrar datos)
set -euo pipefail
cd "$(dirname "$0")/.."
SEGUIR="${1:-}"

# 1. Docker (en la nube de Claude hay que arrancarlo a mano y se cae cuando el entorno se reinicia).
if ! docker info >/dev/null 2>&1; then
  # Tras un reinicio del entorno queda el docker.pid de antes y dockerd no arranca: se quita si no hay ninguno vivo.
  pgrep -x dockerd >/dev/null || rm -f /var/run/docker.pid
  # Y a veces containerd no está en marcha: sin él dockerd se para al arrancar.
  pgrep -x containerd >/dev/null || (nohup containerd >/tmp/containerd.log 2>&1 &)
  sleep 2
  (nohup dockerd >/tmp/dockerd.log 2>&1 &)
  for _ in $(seq 1 30); do docker info >/dev/null 2>&1 && break; sleep 2; done
fi

# 2. La base de datos local.
[ -d node_modules ] || npm ci
if ! docker exec supabase_db_jauria pg_isready -U postgres -q 2>/dev/null; then
  # Sin Studio ni los servicios que no se usan: menos imágenes que bajar (Docker Hub limita las descargas).
  npx supabase start -x studio,postgres-meta,edge-runtime,logflare,vector,supavisor,imgproxy,realtime >/tmp/supabase-start.log 2>&1 || true
  for _ in $(seq 1 60); do docker exec supabase_db_jauria pg_isready -U postgres -q 2>/dev/null && break; sleep 3; done
fi
if [ "$SEGUIR" != "--seguir" ]; then
  npx supabase db reset >/tmp/supabase-reset.log 2>&1
  docker exec -i supabase_db_jauria psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q < scripts/auditoria.sql
fi

# 3. Las claves locales (como en .github/workflows/comprobaciones.yml).
if [ ! -f .env.local ]; then
  npx supabase status -o env > /tmp/estado.env
  valor() { grep "^$1=" /tmp/estado.env | cut -d= -f2- | tr -d '"'; }
  {
    echo "NEXT_PUBLIC_SUPABASE_URL=$(valor API_URL)"
    echo "NEXT_PUBLIC_SUPABASE_ANON_KEY=$(valor ANON_KEY)"
    echo "SUPABASE_SERVICE_ROLE_KEY=$(valor SERVICE_ROLE_KEY)"
    echo "ALMACEN_URL=$(valor STORAGE_S3_URL)"
    echo "ALMACEN_CUBO=club"
    echo "ALMACEN_REGION=local"
    echo "ALMACEN_CLAVE_ID=$(valor S3_PROTOCOL_ACCESS_KEY_ID)"
    echo "ALMACEN_CLAVE_SECRETA=$(valor S3_PROTOCOL_ACCESS_KEY_SECRET)"
    echo "CORREO_SMTP_HOST=127.0.0.1"
    echo "CORREO_SMTP_PUERTO=56325"
    echo "ADMIN_CORREO=admin@jauria.test"
    echo "CRON_SECRET=prueba-local"
  } > .env.local
fi
# Los datos de muestra que leen las pruebas de recorrido (sin pedir nada fuera). Se añaden también a un .env.local que
# ya existía: si no, una copia preparada antes de que llegara uno de estos ficheros nunca lo recibe y su prueba falla
# (pasó el 13/12 con la DGT y el 20/12 con las gasolineras y las alturas).
for linea in \
  "JAURIA_DGT_FICHEROS=e2e/datos/dgt" \
  "JAURIA_GASOLINERAS_FICHERO=e2e/datos/gasolineras/estaciones.json" \
  "JAURIA_ALTURAS_FICHERO=e2e/datos/alturas.json" \
  "BREVO_API_URL=http://127.0.0.1:56399" \
  "BREVO_API_CLAVE=prueba-local"; do
  grep -q "^${linea%%=*}=" .env.local || echo "$linea" >> .env.local
done

# 4. La app, construida con lo que hay en la rama y arrancada (con la clave del cron de correos para poder probarlo).
if [ "$SEGUIR" != "--seguir" ] || [ ! -d .next ]; then
  pkill -f next-server 2>/dev/null || true
  npm run build >/tmp/next-build.log 2>&1
fi
if ! curl -s -o /dev/null -m 3 http://localhost:3002/entrar; then
  (CRON_SECRET=prueba-local nohup npx next start -p 3002 >/tmp/next.log 2>&1 &)
  for _ in $(seq 1 20); do curl -s -o /dev/null -m 3 http://localhost:3002/entrar && break; sleep 2; done
fi

# 5. El navegador de las pruebas: si la versión del proyecto pide otra carpeta que la instalada, se le apunta.
if [ -d /opt/pw-browsers ] && ls /opt/pw-browsers | grep -q '^chromium_headless_shell-'; then
  HAY=$(ls -d /opt/pw-browsers/chromium_headless_shell-* | head -1)
  # browsers.json no se puede pedir con require (el paquete no lo exporta): se lee el fichero tal cual.
  PIDE=$(node -e "try{const b=JSON.parse(require('fs').readFileSync('node_modules/playwright-core/browsers.json','utf8'));console.log(b.browsers.find(x=>x.name==='chromium-headless-shell').revision)}catch{console.log('')}")
  [ -n "$PIDE" ] && [ ! -e "/opt/pw-browsers/chromium_headless_shell-$PIDE" ] && ln -sfn "$HAY" "/opt/pw-browsers/chromium_headless_shell-$PIDE" || true
fi

curl -s -m 5 http://localhost:3002/mantenimiento/estado; echo
echo "Lista: http://localhost:3002 · club /c/auditoria-club · grupo /c/auditoria-grupo · contraseña Jauria-local-2026 · correos http://127.0.0.1:56324"
