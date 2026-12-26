---
name: publicar
description: Junta en `desarrollo` las peticiones listas de Jauría y las deja publicadas y comprobadas en pruebas. Úsala cuando un cambio propio ya tiene su petición abierta, cuando haya peticiones esperando («publica», «júntalo», «¿está en pruebas?») o cuando una publicación haya fallado. No sirve para el sitio real.
---

# Publicar en pruebas

Una petición cada vez, de la más antigua a la más nueva. Si dos van encadenadas (una contiene a la otra), se junta solo
la de arriba y se cierran las demás diciendo en cuál van.

## 1. Mirar la cola

`gh api "repos/srchipiron/jauria/pulls?state=open&base=desarrollo&per_page=100"`

- **Solo peticiones de una rama de este repositorio** (`head.repo.full_name` = `srchipiron/jauria`). El repositorio es
  público: las de copias de otros no se juntan nunca; se apuntan en `PENDIENTES.md` → «Para el dueño».
- Se saltan los borradores y las que su autor marcó como no listas.
- Si hay otra publicación en marcha (`actions/workflows/publicar.yml/runs?per_page=3`), esperar a que acabe.
- Desde las 17:00, solo lo urgente o lo que el dueño esté pidiendo en ese momento.

## 2. Ponerla al día

1. `git fetch origin desarrollo && git merge origin/desarrollo` en su rama. En los apuntes (`historia.md`,
   `PENDIENTES.md`) se quedan los dos lados.
2. Si choca un número, renumera la que entra después: `node scripts/numeros-libres.mjs`, renombrar migración y prueba,
   cambiar los JAU y su mención en `docs/memoria/`, y `node scripts/subir-version.mjs <versión>`.
3. Subir normal (`git push`). Nunca forzar.

## 3. Comprobar

- Verde en GitHub: `gh api repos/srchipiron/jauria/commits/<sha>/check-runs`, sobre el **último** commit.
- Si falla, primero `node scripts/fallos-compartidos.mjs`: si la misma prueba falla en otras ramas, no es de esta
  petición (mirar lo que dependa de la fecha). Repetir un trabajo, una vez como mucho. Nunca saltarse ni apagar una
  prueba para que salga verde.
- Si GitHub no lanza las comprobaciones: `bash scripts/comprobar-todo.sh`.
- **Ojos nuevos:** si cambia código de la app o la base de datos, pasar el subagente `revisor` antes de juntar. Darle el
  cambio en un fichero (`git diff origin/desarrollo...HEAD > <scratchpad>/cambio.diff`) y qué se pretendía, no la
  conclusión propia. Lo grave que confirme se arregla antes. Para solo textos, informes o apuntes no hace falta.
- Si añade algo visible y no toca la portada, la petición tiene que decir por qué.

## 4. Juntar

**Lo normal, con el script:** espera las comprobaciones, la junta y mira que pruebas la sirve (pasos 4 y 5, menos probar lo
nuevo). Antes, el `revisor` si toca. En segundo plano, y no se da por publicada hasta que diga `PUBLICADA`:

```
J=.claude/skills/publicar/scripts/juntar.sh
bash $J --mirar <n> <sha entero>      # cómo está; no junta nada
bash $J <n> <sha entero> "<título con la versión>" <fichero con el mensaje> [/ruta "texto nuevo que tiene que salir"]
```

A mano, si el script se para. Con todo en verde y el mensaje escrito a mano (si lo deja GitHub, copia todos los commits de la rama):

```
gh api -X PUT repos/srchipiron/jauria/pulls/<n>/merge -f merge_method=squash -f sha=<sha comprobado> \
  -f commit_title="<título con la versión final> (#<n>)" -f commit_message="<dos o tres líneas de lo que trae>"
```

## 5. Ver que está en el aire

1. «Publicar» corre solo cuando acaban las comprobaciones de `desarrollo` (unos 15-20 minutos). Con migración, la app se
   pone sola «En boxes» un momento.
2. No darlo por publicado hasta que `https://pruebas.jauria.club/mantenimiento/estado` diga **ese commit**, su versión y
   `"bd":true`.
3. Probar lo nuevo allí, en tamaño de móvil y como lo usaría alguien. Leer, no escribir: hay clubes de verdad.
4. Si «Publicar» no arrancó, lanzarlo a mano una vez (`workflow_dispatch`, «En boxes» auto). Vercel gratis admite 100
   publicaciones al día: no repetir para probar; si se agotó, al día siguiente.
5. Si la app nueva no responde, `publicar.mjs` vuelve sola a la anterior. Si lo que falla es una función, deshacer con
   otra petición. Contarlo tal cual.

Después, la rama siguiente sale otra vez de `origin/desarrollo`, con nombre nuevo.
