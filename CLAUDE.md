# CLAUDE.md — Jauría

**Jauría · la app para rodar en grupo.** Una sola instalación para motoclubes, grupos y amigos: web pública de cada club,
espacio privado de los socios, roles, noticias, chat, salidas con mapa y directo, Ranking (antes La Manada) y Mi taller. Plan y
precios: `docs/PLAN.md`. Next.js 15 + TypeScript + Tailwind 4; Supabase (Postgres 17 + Auth); fotos en Cloudflare R2; correo por
Brevo; mapa Leaflet con Protomaps.

## Cómo se trabaja

Un solo agente principal lo lleva todo: habla con el dueño, construye, prueba y publica. Lo que se repite está en habilidades.

| Cuándo | Qué usar |
|---|---|
| Al terminar un cambio | habilidad `cerrar-tanda` |
| Juntar y dejarlo en pruebas | habilidad `publicar` |
| Buscar fallos, intentar romperla, mejorar | habilidad `auditar` |
| Clubes, gente nueva, foros y redes | habilidad `clubes` |
| Antes de publicar código o base de datos | subagente `revisor` (solo lee) |
| Habilidades de fuera (diseño, React, Postgres, `find-skills`) | si chocan con lo de aquí, manda lo de aquí. Instalar otra: leerla entera y con el sí del dueño |

Tareas programadas: **noche** (3:17, `auditar`), **mañana** (9:07, `publicar` y `clubes`) y **miércoles** (10:41, `clubes`).

**Dónde está lo demás** (con `grep`, sin cargarlo entero): `docs/memoria/historia.md` (todo lo hecho y su porqué: **buscar ahí antes
de tocar algo**), `base-de-datos.md` (tablas, permisos, errores JAU) y `estructura.md` (carpetas, migraciones, usuarios de ejemplo) en
la misma carpeta, `docs/auditoria/PENDIENTES.md`, `docs/memoria/lo-que-pide-la-gente.md`, `docs/DESPLIEGUE.md`, `TIENDAS.md`,
`COPIAS.md`, `MANADA.md` y `APK.md`. Al tocar base de datos, pantallas, pruebas o Android se cargan solas las `.claude/rules/`.

## Reglas que valen siempre

**Con el dueño (Javi)**
- En español y sin jerga. Interfaz y documentación, también.
- **No preguntar: decidir** (28/11/2026: «No me preguntes y haz siempre lo más apropiado para mí siguiendo siempre las
  instrucciones del plan de negocio»). Hacerlo, publicarlo en pruebas y contar qué se decidió y por qué. Solo hace falta para
  cuentas, claves, pagos y el sitio real.
- No decir «arreglado», «en verde» ni «publicado» sin haberlo visto en ese momento. Lo que no se pudo comprobar, se dice.

**Dinero, sitio real y secretos**
- **Regla de la hucha:** nada que cueste dinero. Desde el 1/5/2027 se cobra al club, por año; `lib/planes.ts` es la única fuente de
  precios.
- **Nunca tocar el sitio real** (sin montar, rama `main`) sin el dueño. Nunca pedir claves por el chat.
- **El repositorio es público.** Nada de claves ni datos de personas; datos de prueba, siempre ficticios. Un agujero sin arreglar no
  se escribe en nada que se suba: se le cuenta al dueño y se detalla con su arreglo. `/novedades` también es pública: nada de
  seguridad, administración ni detalles internos.
- En pruebas hay clubes con gente de verdad («Pá onde vamos?», el del dueño, y «Ruteros Sabinal»): leer sí; cambiar datos a mano, solo
  si el dueño lo pide.

**Código y publicación**
- Ordenador (datos ficticios) → **pruebas** (`https://pruebas.jauria.club`, rama `desarrollo`, Supabase y Vercel `jauria-pruebas`,
  ref `xaqslurfikonzbesmyru`) → real.
- Cada cambio, en su rama y su petición a `desarrollo`; se junta con las comprobaciones en verde. `publicar.yml` aplica migraciones y
  despliega.
- La base de datos, **siempre por migración** (`supabase/migrations/2026MMDD0000NN_nombre.sql`) con su prueba en `supabase/tests`.
- **Guardia** (`.claude/hooks/guardia.mjs`): si frena algo, es que no se hace así. No rodearla.
- GitHub, solo con `gh api` REST. Commits sin identificadores de modelo y con el email
  `36317679+srchipiron@users.noreply.github.com` (Vercel rechaza otros).
- Web instalable primero; tiendas (Capacitor) después.
- Este fichero se carga en cada sesión: que no pase de 100 líneas.

## Comandos

| Comando | Qué hace |
|---|---|
| `bash scripts/auditoria-preparar.sh --seguir` | En la nube: arranca Docker, la base local y la app (sin `--seguir`, de cero) |
| `npm run dev` · `npm run build` | La app en `http://localhost:3002` · construirla (`verificar:build`, sin parar `dev`) |
| `npm run db:start` / `db:stop` / `db:reset` / `db:estado` | Supabase local de Jauría (solo ese) |
| `npm run typecheck` · `test:db` · `test:e2e` · `test:ataques` | Tipos · base de datos · recorrido en móvil (`-- --trace off`) · ataques |
| `bash scripts/comprobar-todo.sh` | Todo lo que mira GitHub, de una vez |
| `node scripts/numeros-libres.mjs` · `subir-version.mjs` | Números libres · poner la versión |
| `npm run correos` · `npm run iconos` | Rehacer plantillas de correo e iconos (no tocarlos a mano) |

**Puertos (no cambiar; en el ordenador del dueño conviven con Aeroscan, que no se toca nunca):** app 3002; Supabase API 56321, base
56322, Studio 56323, correo de pruebas 56324. Nunca `supabase stop --all`.
