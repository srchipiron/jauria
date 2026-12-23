#!/usr/bin/env bash
# Mete los datos de una copia en un proyecto de Supabase NUEVO, con las migraciones ya puestas. Pasos: docs/COPIAS.md.
#
#   bash scripts/recuperar-copia.sh <carpeta con datos.sql> <dirección de la base nueva>
#
# La estructura no sale de la copia, sino de las migraciones: con `esquema.sql` en un proyecto nuevo, las tablas y
# funciones quedaban abiertas a cualquiera y faltaban las tareas de cada noche (comprobado el 22/12/2026).
set -euo pipefail
CARPETA="${1:?Falta la carpeta de la copia}"
BASE="${2:?Falta la dirección de la base nueva}"
[ -f "$CARPETA/datos.sql" ] || { echo "En $CARPETA no está datos.sql"; exit 1; }
p() { psql "$BASE" -v ON_ERROR_STOP=1 -qAt "$@"; }

[ "$(p -c "select to_regclass('public.clubes') is not null")" = "t" ] \
  || { echo "Faltan las migraciones: antes, npx supabase db push."; exit 1; }
[ "$(p -c "select count(*) from auth.users")" = "0" ] \
  || { echo "Esa base ya tiene cuentas: no se toca. La copia va en un proyecto nuevo."; exit 1; }
if [ -f "$CARPETA/migracion.txt" ]; then
  de=$(cat "$CARPETA/migracion.txt"); hay=$(p -c "select max(version) from supabase_migrations.schema_migrations")
  [ "$de" = "$hay" ] || { echo "La copia es de la migración $de y la base está en la $hay. Usa el código de ese día (ver docs/COPIAS.md)."; exit 1; }
fi

# Todo o nada. Las migraciones dejan puestas unas pocas filas (ajustes): se quitan, que las buenas vienen en la copia.
{
  p -c "select 'truncate ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' cascade;' from pg_tables where schemaname in ('public', 'private')"
  echo "set session_replication_role = replica;"
  cat "$CARPETA/datos.sql"
} > "$CARPETA/.meter.sql"
trap 'rm -f "$CARPETA/.meter.sql"' EXIT
psql "$BASE" -v ON_ERROR_STOP=1 -q --single-transaction -f "$CARPETA/.meter.sql" > /dev/null
p -c "select 'Recuperado: ' || (select count(*) from public.clubes) || ' clubes, ' || (select count(*) from auth.users) || ' cuentas y ' || (select count(*) from public.salidas) || ' salidas.'"
