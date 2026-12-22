#!/usr/bin/env bash
# La copia de la base de datos: la saca, la cifra, la guarda en un cubo PRIVADO de R2 y comprueba que se puede abrir.
# La lanza .github/workflows/copia.yml cada noche. Cómo ponerla en marcha y recuperar: docs/COPIAS.md.
#
#   COPIA_ORIGEN     Opciones de `supabase db dump`: `--linked` (en GitHub) o `--local` (para probarla aquí).
#   COPIA_CLAVE      Contraseña para cifrar.
#   COPIA_CUBO       El cubo privado. Nunca el de las fotos, que se lee desde internet.
#   ALMACEN_URL      La dirección S3 de R2. AWS_ACCESS_KEY_ID y AWS_SECRET_ACCESS_KEY: la llave de ese cubo.
#   COPIA_CARPETA    Carpeta dentro del cubo (pruebas o real).
set -euo pipefail

: "${COPIA_CLAVE:?}" "${COPIA_CUBO:?}" "${ALMACEN_URL:?}" "${AWS_ACCESS_KEY_ID:?}" "${AWS_SECRET_ACCESS_KEY:?}"
ORIGEN="${COPIA_ORIGEN:---linked}"
CARPETA="${COPIA_CARPETA:-pruebas}"
DIAS="${COPIA_DIAS:-30}"
MINIMO=7 # por muy viejas que sean, siempre quedan estas
FECHA="${COPIA_FECHA:-$(TZ=Europe/Madrid date +%F)}"
NOMBRE="jauria-$FECHA.tar.gz.gpg"

if [ "$COPIA_CUBO" = "${ALMACEN_CUBO:-}" ]; then
  echo "::error::COPIA_CUBO es el cubo de las fotos, que es público. La copia va en uno privado."
  exit 1
fi

T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
s3() { aws --endpoint-url "$ALMACEN_URL" "$@"; }
cifrar() { gpg --batch --yes --pinentry-mode loopback --passphrase-fd 3 "$@" 3<<<"$COPIA_CLAVE"; }

echo "Sacando la copia…"
mkdir "$T/copia"
npx supabase db dump "$ORIGEN" --role-only -f "$T/copia/roles.sql"
npx supabase db dump "$ORIGEN" -f "$T/copia/esquema.sql"
# Sin las tablas internas del almacén de Supabase: las fotos van en R2 y al recuperar chocaban con las del proyecto nuevo.
SIN=()
for t in buckets objects buckets_analytics buckets_vectors vector_indexes s3_multipart_uploads s3_multipart_uploads_parts prefixes; do
  SIN+=(-x "storage.$t")
done
npx supabase db dump "$ORIGEN" --data-only --use-copy "${SIN[@]}" -f "$T/copia/datos.sql"
# De qué migración es, para recuperarla con el código de ese día.
ls supabase/migrations | sed -n 's/^\([0-9]*\)_.*/\1/p' | sort | tail -1 > "$T/copia/migracion.txt"
# Que no salga una copia vacía sin avisar.
grep -q 'COPY "public"."clubes"' "$T/copia/datos.sql"
grep -q 'COPY "auth"."users"' "$T/copia/datos.sql"
! grep -q 'COPY "storage"' "$T/copia/datos.sql"

tar -czf - -C "$T/copia" . | cifrar --symmetric --cipher-algo AES256 -o "$T/$NOMBRE"
s3 s3 cp "$T/$NOMBRE" "s3://$COPIA_CUBO/$CARPETA/$NOMBRE" --only-show-errors

echo "Comprobando la guardada…"
s3 s3 cp "s3://$COPIA_CUBO/$CARPETA/$NOMBRE" "$T/bajada" --only-show-errors
mkdir "$T/abierta"
cifrar --decrypt "$T/bajada" 2>/dev/null | tar -xzf - -C "$T/abierta"
diff -r "$T/copia" "$T/abierta"

# Las de hace más de $DIAS días se quitan, pero siempre quedan las $MINIMO últimas (si un día deja de hacerse, no se vacía).
LIMITE=$(date -d "$FECHA - $DIAS days" +%F)
s3 s3api list-objects-v2 --bucket "$COPIA_CUBO" --prefix "$CARPETA/jauria-" --query 'Contents[].Key' --output text \
  | tr '\t' '\n' | { grep -E '/jauria-[0-9]{4}-[0-9]{2}-[0-9]{2}\.tar\.gz\.gpg$' || true; } | sort -r > "$T/lista"
tail -n +$((MINIMO + 1)) "$T/lista" | while read -r clave; do
  dia=$(basename "$clave" .tar.gz.gpg)
  if [[ "${dia#jauria-}" < "$LIMITE" ]]; then
    s3 s3 rm "s3://$COPIA_CUBO/$clave" --only-show-errors
    echo "Quitada por antigua: $clave"
  fi
done

echo "Copia del $FECHA guardada y comprobada ($(du -h "$T/$NOMBRE" | cut -f1)). Había $(wc -l < "$T/lista")."
