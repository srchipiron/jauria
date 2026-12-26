#!/usr/bin/env bash
# Espera las comprobaciones de una petición a desarrollo, la junta y mira que pruebas la sirve. Cuándo y con qué permiso:
# ../SKILL.md. Se lanza en segundo plano: tarda unos 40 minutos.
#   bash juntar.sh <petición> <sha entero> "<título, sin el número>" <fichero con el mensaje> [<ruta> "<texto que tiene que salir>"]
#   bash juntar.sh --mirar <petición> <sha entero>      solo dice cómo está; no espera ni junta
set -u
R=repos/srchipiron/jauria
WEB=https://pruebas.jauria.club
parar() { echo "NO: $*" >&2; exit 1; }

mirar=no
[ "${1:-}" = --mirar ] && { mirar=si; shift; }
N=${1:-} SHA=${2:-} TITULO=${3:-} MENSAJE=${4:-} RUTA=${5:-} TEXTO=${6:-}
[[ $N =~ ^[0-9]+$ && $SHA =~ ^[0-9a-f]{40}$ ]] || parar "faltan el número de la petición y su commit entero"
[ $mirar = si ] || [[ -n $TITULO && -s $MENSAJE ]] || parar "faltan el título y el fichero con el mensaje"
[ -z "$RUTA" ] || [ -n "$TEXTO" ] || parar "con una ruta hay que decir qué texto tiene que salir"

# Solo peticiones abiertas, a desarrollo, de una rama de este repositorio y con ese último commit.
comprobar_peticion() {
  local p
  p=$(gh api "$R/pulls/$N" --jq '"\(.state) \(.draft) \(.base.ref) \(.head.repo.full_name) \(.head.sha)"') || parar "GitHub no contesta"
  [ "$p" = "open false desarrollo srchipiron/jauria $SHA" ] || parar "la petición $N no se puede juntar así: $p"
}
comprobaciones() { gh api "$R/commits/$SHA/check-runs?per_page=100" --jq '.check_runs[]|"\(.name): \(.status) \(.conclusion)"'; }
# Al día con desarrollo: el verde de una rama atrasada no dice nada de cómo queda junta (dos migraciones con el mismo número).
al_dia() { [ "$(gh api "$R/compare/desarrollo...$SHA" --jq .behind_by)" = 0 ] || parar "la rama va por detrás de desarrollo: ponerla al día (paso 2) y volver a empezar"; }
# Comprobaciones o Publicar de otra que acaba de entrar.
ocupado() { gh api "$R/actions/runs?branch=desarrollo&per_page=20" --jq '[.workflow_runs[]|select((.name=="Comprobaciones" or .name=="Publicar") and .status!="completed")]|length'; }
# La publicación de ese commit; las saltadas no cuentan.
la_suya() { gh api "$R/actions/workflows/publicar.yml/runs?per_page=10" --jq "[.workflow_runs[]|select(.head_sha==\"$JUNTO\" and .status==\"completed\" and .conclusion!=\"skipped\")][0].conclusion // empty"; }
publicacion() { gh api "$R/actions/workflows/publicar.yml/runs?per_page=1" --jq '.workflow_runs[0]|"\(.head_sha) \(.status) \(.conclusion)"'; }

comprobar_peticion
al_dia
if [ $mirar = si ]; then
  comprobaciones
  echo "Publicar: $(publicacion)"
  curl -s -m 15 "$WEB/mantenimiento/estado"; echo
  exit 0
fi

# Hasta una hora. Sin ninguna comprobación a la vista no se junta.
for _ in $(seq 120); do
  c=$(comprobaciones) || c=""
  echo "$c" | grep -qE "failure|cancelled|timed_out|action_required" && parar "en rojo: $c"
  echo "$c" | grep -qx "Tipos, base de datos y recorrido: completed success" && ! echo "$c" | grep -qvE ": completed (success|skipped|neutral)$" && break
  c=""; sleep 30
done
[ -n "$c" ] || parar "las comprobaciones no han acabado en una hora"
echo "$c"
for _ in $(seq 120); do o=$(ocupado); [ "$o" = 0 ] && break; sleep 30; done
[ "$o" = 0 ] || parar "hay otra publicación en marcha que no acaba"

comprobar_peticion
al_dia
JUNTO=$(gh api -X PUT "$R/pulls/$N/merge" -f merge_method=squash -f sha="$SHA" -f commit_title="$TITULO (#$N)" -F commit_message=@"$MENSAJE" --jq .sha) ||
  parar "GitHub no ha confirmado que la haya juntado. Mirarlo antes de repetir: $(gh api "$R/pulls/$N" --jq '"juntada: \(.merged)"')"
echo "Juntada: $JUNTO"

for _ in $(seq 120); do
  p=$(la_suya); [ -n "$p" ] && break
  sleep 30
done
[ "$p" = success ] || parar "juntada, pero Publicar no ha acabado bien: ${p:-no ha corrido}"
estado=$(curl -s -m 15 "$WEB/mantenimiento/estado"); echo "$estado"
[[ $estado == *"\"commit\":\"${JUNTO:0:7}"* && $estado == *'"bd":true'* && $estado == *'"mantenimiento":false'* ]] || parar "pruebas no sirve ese commit, o está «En boxes»"
for r in / /rutas /novedades /entrar /crear; do
  c=$(curl -s -m 20 -o /dev/null -w '%{http_code}' "$WEB$r"); echo "$r $c"
  [ "$c" = 200 ] || parar "$r no contesta bien"
done
[ -z "$RUTA" ] || { curl -s -m 20 "$WEB$RUTA" | grep -qF -- "$TEXTO" || parar "en $RUTA no sale «$TEXTO»"; echo "«$TEXTO» sale en $RUTA"; }
echo "PUBLICADA"
