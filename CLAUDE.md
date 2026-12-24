# CLAUDE.md — Jauría

**Jauría · la app para rodar en grupo.** Una sola instalación para motoclubes, grupos y amigos: web pública de cada
club, espacio privado de los socios, roles, noticias, chat, salidas con mapa y directo, Ranking (antes La Manada: puntos, rangos,
logros) y Mi taller. Plan y precios: `docs/PLAN.md`.

**Este fichero se carga en cada sesión: que no pase de ~200 líneas.** Lo demás está en `docs/memoria/` y se busca con
`grep` cuando hace falta (recomendación de la documentación de Claude Code; no usar índices ni grafos aparte):

| Dónde | Qué hay |
|---|---|
| `docs/memoria/historia.md` | Todo lo hecho, por versión, migración y fecha, con el porqué de cada decisión (antes estaba aquí). Buscar ahí antes de tocar algo: `grep -n "palabra" docs/memoria/historia.md` |
| `docs/memoria/lo-que-pide-la-gente.md` | Lo que dicen y piden moteros de fuera (foros, redes), qué se les contestó e ideas para pulir. Apuntar cada mensaje nuevo que pase el dueño |
| `docs/memoria/base-de-datos.md` | Tablas, roles, permisos, RLS y el **catálogo de errores JAU** |
| `docs/memoria/estructura.md` | Qué hay en cada carpeta y la lista de migraciones |
| `docs/auditoria/GUIA.md`, `PENDIENTES.md`, `LECCIONES.md` | Cómo trabaja el taller de agentes, lo pendiente y lo aprendido |
| `docs/DESPLIEGUE.md`, `docs/TIENDAS.md`, `docs/COPIAS.md`, `docs/MANADA.md` | Sitio real, tiendas, copias, diseño de La Manada |
| `.claude/rules/` | Reglas que se cargan solas al tocar base de datos, pantallas o pruebas |
| `.claude/skills/cerrar-tanda/` | Lo que hay que hacer al terminar un cambio (novedad, versión, ayuda, memoria, petición) |
| `.claude/skills/find-skills/` | De Vercel (`skills-lock.json`): buscar habilidades ya hechas. Leer entera la que se encuentre y contar con el sí del dueño antes de instalarla |
| `.claude/skills/` de fuera | `web-design-guidelines` (repasar pantallas), `vercel-react-best-practices` (rapidez), `supabase-postgres-best-practices` (base de datos). Si chocan con lo de aquí (textos en inglés, `loading.tsx`, colores), manda lo de aquí |

## Decisiones firmes

- **No preguntar: decidir** (dueño, 28/11/2026: «No me preguntes y haz siempre lo más apropiado para mí siguiendo
  siempre las instrucciones del plan de negocio»). Elegir lo más conveniente, hacerlo, publicarlo en **pruebas** y
  contar después qué se decidió y por qué. El dueño solo hace falta para cuentas, claves, pagos y el sitio real.
- **Regla de la hucha:** nada que cueste dinero. Meta: clubes activos para mayo de 2027 (desde el 1/5/2027 se cobra
  al club, por año; `lib/planes.ts` es la única fuente de precios).
- Hablar al dueño (Javi) **en español, sin jerga técnica**. Interfaz y documentación en español.
- Web instalable primero; tiendas (Capacitor) después. Cuantos menos clics mejor; nada escondido en desplegables.
- Clubes con gente de verdad **en pruebas**: «Pá onde vamos?» (`pa-onde-vamos`, el del dueño) y «Ruteros Sabinal»
  (`sabinal`, club piloto). Cuidado al tocar datos de pruebas.
- **Nunca tocar el sitio real** (aún sin montar) sin el dueño. Nunca pedir claves por el chat.

## Forma de trabajo

- Tres sitios: ordenador (datos ficticios) → **pruebas** (`https://pruebas.jauria.club`, Supabase `jauria-pruebas`
  ref `xaqslurfikonzbesmyru`, Vercel `jauria-pruebas`) → real (sin montar, rama `main`).
- Rama `desarrollo` = pruebas. Cada cambio va en una petición a `desarrollo`; **solo Puri Publica las junta**
  (`docs/auditoria/papeles/publicar.md`). `publicar.yml` aplica migraciones y despliega tras las comprobaciones
  (`comprobaciones.yml`: tipos, pgTAP, construcción, recorrido en móvil). Vercel no despliega solo
  (`git.deploymentEnabled: false`).
- Cambios de base de datos **siempre por migración** (`supabase/migrations/2026MMDD0000NN_nombre.sql`) con su prueba
  pgTAP en `supabase/tests/NN_nombre.test.sql`.
- En la nube de Claude: Docker se arranca a mano (`bash scripts/auditoria-preparar.sh --seguir`; si `dockerd` no
  arranca, antes `containerd`). GitHub solo por `gh api` REST.
- **Guardia** (`.claude/hooks/guardia.mjs`, puesta en `.claude/settings.json`): frena forzar al subir, subir a `main` o
  `desarrollo`, parar todos los Supabase, desplegar al sitio real, modelos en commits y tocar otra base que la de
  pruebas. Si frena algo, es que no se hace así. Sus pruebas: `node .claude/hooks/guardia.test.mjs`.
- Email de git del repositorio: `36317679+srchipiron@users.noreply.github.com` (Vercel rechaza otros).

## Tecnología y comandos

Next.js 15 (App Router) + TypeScript + Tailwind 4 + componentes tipo shadcn (`components/ui`); Supabase (Postgres 17 +
Auth) local con Docker; fotos en Cloudflare R2; correo por Brevo; mapa Leaflet con Protomaps. Tema claro u oscuro;
el color de cada club es `--primary` en sus pantallas.

| Comando | Qué hace |
|---|---|
| `npm run dev` | La app en `http://localhost:3002` |
| `npm run db:start` / `db:stop` / `db:reset` / `db:estado` | Supabase local de Jauría (solo ese) |
| `npm run test:db` | Pruebas pgTAP de la base de datos (1.602 comprobaciones el 22/12/2026) |
| `npm run test:e2e` | Recorrido en móvil con Playwright (`--trace off`; `-g "nombre"` para una) |
| `npm run typecheck` | Tipos |
| `npm run build` / `verificar:build` | Construir (el segundo, sin parar `dev`, en `.next-verificar`) |
| `npm run correos` | Rehace `supabase/templates` desde `lib/correo/diseno.ts` (no tocarlas a mano) |
| `npm run iconos` | Iconos PNG desde `public/icono.svg` (sale de `lib/lobo.ts`) |

**Puertos (no cambiar; en el ordenador del dueño conviven con Aeroscan, que no se toca nunca):** app 3002; Supabase
API 56321, base 56322, Studio 56323, correo de pruebas 56324. Nunca `supabase stop --all`.

## Usuarios de ejemplo (solo local, contraseña `Jauria-local-2026`)

`presidente@demo.test` (Ramón, presidente) · `junta@demo.test` (Lucía) · `tesorero@demo.test` (Andrés) ·
`ruta@demo.test`, `ruta2@demo.test` (jefes de ruta) · `socio@demo.test`…`socio4@demo.test` (Elena, Javi, Nuria, Toni) ·
`aspirante@demo.test`, `aspirante2@demo.test` · `simpatizante@demo.test` (Pepe) · segundo club: `presidente@norte.test`,
`socio@norte.test`, `socio2@norte.test` · `admin@jauria.test` (administración; pide código del móvil).
Clubes: `demo` (Motoclub Viento Sur) y `ejemplo-norte` (Moto Club Cabo Mayor). `socio4@demo.test` es de la prueba de
recorrido: no apuntarlo a nada en el seed. Las pruebas cuentan filas del seed: si cambia, revisarlas.

## Reglas que no hay que olvidar

**Base de datos** (más en `.claude/rules/base-de-datos.md`):
- Reglas de negocio en Postgres (disparadores y funciones); la interfaz solo avisa antes. Errores con
  `raise exception '<español>' using hint = 'JAUxxx'` (catálogo en `docs/memoria/base-de-datos.md`).
- Cada tabla lleva `club_id` y la RLS separa clubes: `club_id = any ((select private.clubes_con('permiso'))::uuid[])`.
- Desde la migración 20 las tablas nuevas nacen cerradas: cada migración hace sus `grant`. Columnas nuevas de
  `clubes`, `noticias` o `salidas` no las ve `anon` sin `grant select (columna) … to anon`.
- Datos sensibles aparte y solo por funciones: `perfiles_reservados` (teléfono, emergencia), `motos_reservado`
  (matrícula), Mi taller (solo su dueño). No añadirlos a listados.
- **Puntos:** todo lo de una salida mira `fue is not false` y `private.salida_cuenta`; al tocar puntos, cambiar a la
  vez `manada`, `private.puntos_de` y `resumen_de_salida` (el tope diario está en los tres).
- Tablas nuevas de un club que lleva la junta: su disparador `zz_registro_admin`. Claves ajenas siempre con índice.

**Pantallas** (más en `.claude/rules/pantallas.md`):
- Móvil primero (375 px): botones grandes, letra de 16 px en campos, menú abajo; mirar también las dos columnas de `xl`.
- En pantallas que ve un grupo, nada de «socios», «club» o «junta» a mano: `palabras(tipo)`, `nombresDeRol`,
  `papelEnElClub`, `nombreVisible()`.
- Fechas siempre en hora peninsular (`lib/formato.ts`); para quedar (día y hora), `ElegirFecha`; un día suelto lejano o pasado, el de
  la fecha del móvil.
- Nada recarga la página para cambiar algo dentro de ella (pestañas y filtros con estado en la pantalla).
- Diseño sin «pinta de IA»: sin halos, degradados decorativos, pastillas ni un icono por línea. Rayas con
  `border-tono/10`, nunca `white/…`. Contraste de 4,5:1.
- Sin `loading.tsx` y sin importar CSS desde componentes de pantallas.

**Cada cambio que se nota** (habilidad `cerrar-tanda`): novedad en `lib/novedades.ts` con la voz de Javi (como mucho
3 entradas; lo viejo a `RESUMEN`), la misma versión en `package.json` y `package-lock.json`, pregunta en
`lib/ayuda.ts`, guía en `lib/guias.ts` si hay algo que aprender, portada (`components/portada.tsx`) si cambia lo que la app hace,
`/privacidad` si se guardan datos de personas, y su entrada en `docs/memoria/historia.md`. `/novedades` es pública:
nada de seguridad, administración ni detalles internos.

**Commits y peticiones:** sin identificadores de modelo. Datos de prueba siempre ficticios.
