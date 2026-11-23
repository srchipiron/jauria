# CLAUDE.md — Jauría

**Jauría · la app de tu motoclub.** Herramienta para que un motoclub lleve el club desde un solo sitio: web pública, espacio privado de los socios, roles, noticias, chat y salidas. Cada club la administra por su cuenta; una sola instalación para todos los clubes.

El plan completo, la competencia y las decisiones están en `docs/PLAN.md`. Léelo antes de proponer o construir nada.

## Estado

Fase 1 (23/11/2026): **base y prototipo para enseñar a una junta**. Hay web pública del club, entrada con email y contraseña, inicio del socio, salidas con «me apunto», panel de la junta (noticias, salidas, solicitudes y socios) y la página «Cómo instalarla». Todo en local; sin dominios comprados ni nada publicado.

Fuera todavía: chat, cuotas, documentos, GPX y mapas, avisos push, subdominios por club (hoy `/c/<club>`), cobros, IA, altas de socios desde la app, cambiar roles y permisos desde la app (la base de datos ya lo admite) y editar o borrar noticias y salidas ya creadas.

## Decisiones firmes

- Primero **web instalable**; el salto a las tiendas (envoltorio) viene después.
- Club piloto: **Sabinal (Almería)**.
- Dirección: `jauria.club`, cada club en `nombre.jauria.club`.
- Interfaz y documentación en **español**; hablar al dueño siempre en español y sin jerga técnica.
- Cuantos menos clics mejor: no esconder pantallas en desplegables.

## Propuesto, sin confirmar

- Tecnología: es la que ya está montada (abajo). El dueño no la ha confirmado expresamente.
- Alcance y precios de la primera versión: ver `docs/PLAN.md`.
- Reparto de permisos por rol: el de `docs/PLAN.md`, con un cambio: la **junta también puede crear salidas** (para que el panel sirva entero con un usuario de junta). Cada club puede tener el suyo.
- El simpatizante no puede apuntarse a salidas desde la app (ve lo mismo que la web pública).

## Forma de trabajo (aprobada por el dueño el 23/11/2026)

Tres sitios separados; ningún cambio llega a los socios sin pasar antes por pruebas, y los datos reales no se mezclan con los de ejemplo.

| Sitio | Para qué | Datos | Estado |
|---|---|---|---|
| Ordenador del dueño | Construir y probar | Ficticios | Montado |
| Pruebas (internet, `https`) | Verla en el móvil, enseñarla, probar antes de publicar | Ficticios | Montado: `https://jauria-pruebas.vercel.app` |
| Real | Lo que usan los socios | Reales | Sin montar |

Camino de un cambio: ordenador → GitHub (repositorio privado) → comprobaciones automáticas (`.github/workflows/comprobaciones.yml`: tipos, pruebas de base de datos, construcción y recorrido en móvil) → pruebas → visto bueno del dueño → real. Rama `desarrollo` para pruebas y `main` para real. Los cambios de base de datos van siempre por migraciones, nunca tocando la base real a mano.

Servicios propuestos: GitHub; Supabase en la nube con dos proyectos (pruebas en plan gratuito, real en Pro, región europea); alojamiento en Vercel (Render es la alternativa: el dueño lo conoce y le gusta; se descartó montarlo el 23/11 para decidir esto con calma); correo con Resend o Brevo; dominio `jauria.club`. **Nada de esto está contratado ni creado todavía.** Las cuentas y contraseñas las crea el dueño.

Orden: 1) GitHub y comprobaciones automáticas · 2) sitio de pruebas · 3) pantallas de alta de socios y recuperar contraseña · 4) sitio real y parte legal (aviso legal, privacidad, contrato de tratamiento de datos con cada club) antes de que entre Sabinal.

Paso 1 hecho (23/11/2026): repositorio privado `https://github.com/srchipiron/jauria` (remoto `origin`, rama `desarrollo`); las comprobaciones automáticas pasan en GitHub (unos 3 minutos). Todavía no existe la rama `main`: se crea al montar el sitio real. En este equipo no está la herramienta `gh`; el resultado de las comprobaciones se mira en la pestaña «Actions» del repositorio. GitHub exigirá verificación en dos pasos en la cuenta a partir del 31/12/2026: la tiene que activar el dueño.

Paso 2, sitio de pruebas (23/11/2026):
- **Base de datos, hecha.** Supabase en la nube: organización «Jauría» (plan gratuito) y proyecto `jauria-pruebas` (referencia `xaqslurfikonzbesmyru`, Europa, `https://xaqslurfikonzbesmyru.supabase.co`). Tiene la estructura y los datos de ejemplo. Comprobado desde fuera: lo público se ve sin sesión, lo privado no, y un socio de ejemplo entra.
- Los usuarios de ejemplo de pruebas tienen **otra contraseña**, distinta de la local: está en `.env.pruebas` (fuera de git), junto con la dirección y la clave pública del proyecto.
- El registro libre está apagado en ese proyecto (Authentication > Sign In / Providers), como en local.
- La carga se hizo pegando el SQL en el editor de Supabase, así que **el proyecto no tiene historial de migraciones**. Cuando se automatice con `supabase db push`, antes hay que marcar las dos migraciones como aplicadas (`supabase migration repair --status applied …`).
- La contraseña de la base de datos la generó Supabase y no está guardada en ningún sitio; se cambia en los ajustes del proyecto si hace falta.
- El plan gratuito pausa el proyecto tras una semana sin uso: se reactiva desde el panel de Supabase.
- La conexión directa de Claude con Supabase (MCP) solo alcanza a la organización «Mbl-test», no a «Jauría».
- **Alojamiento, hecho.** Vercel, cuenta del dueño «ramix10-6319» (plan Hobby, gratuito: no admite uso comercial, vale solo mientras sean pruebas). Proyecto `jauria-pruebas`, conectado a GitHub con acceso solo al repositorio `jauria`. Dirección: **`https://jauria-pruebas.vercel.app`**. Variables puestas en Vercel: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (la clave pública). Esa dirección está puesta como «Site URL» en Supabase.
- Cada subida a la rama `desarrollo` se publica sola en pruebas. **Vercel no espera a las comprobaciones de GitHub**: publica aunque fallen. Pendiente de decidir si se encadena (publicar solo si pasan).
- Comprobado desde fuera (23/11/2026): portada, web de los dos clubes, entrar, instalar, manifest e iconos responden; lo de socios no sale sin sesión; las pantallas privadas mandan a entrar; en la versión publicada no salen los botones de usuarios de ejemplo. **Sin comprobar:** entrar con un usuario y la instalación en un móvil real (lo prueba el dueño).

Paso 2 terminado. Siguiente: paso 3, pantallas de alta de socios y recuperar contraseña.

## Tecnología

Next.js 15 (App Router) + TypeScript + Tailwind 4 + componentes al estilo shadcn/ui (`components/ui`), y Supabase local con Docker (Postgres 17 + Auth). Un solo tema, oscuro; el color de cada club (`clubes.color`) se aplica como `--primary` en sus pantallas.

## Puesta en marcha

Requisitos: Node y Docker Desktop abierto.

```
npm install
npm run db:start      # arranca el Supabase de Jauría (la primera vez tarda)
npm run db:estado     # enseña la dirección y las claves locales
# copia .env.example a .env.local y pon la clave «anon» que da el comando anterior
npm run dev           # http://localhost:3002
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | La app en `http://localhost:3002` |
| `npm run db:start` / `db:stop` | Arranca / para el Supabase de Jauría (y solo ese) |
| `npm run db:reset` | Borra la base local y la deja con los datos de ejemplo |
| `npm run db:estado` | Direcciones y claves locales |
| `npm run test:db` | Pruebas de la base de datos (RLS y reglas): 57 comprobaciones |
| `npm run test:e2e` | Prueba del recorrido en tamaño móvil (arranca la app si no lo está; necesita `.env.local`) |
| `npm run typecheck` | Comprueba los tipos |
| `npm run build` | Construye la versión publicable (parar antes `npm run dev`: comparten la carpeta `.next`) |
| `npm run iconos` | Regenera los iconos PNG desde `public/icono.svg` |

**Puertos (no cambiar: en este equipo conviven con Aeroscan).** App: 3002. Supabase de Jauría: `project_id = "jauria"`, API 56321, base de datos 56322, Studio 56323, buzón de correo de pruebas 56324. Aeroscan usa 543xx (datos reales del equipo, **no se toca nunca**) y 553xx, y las apps 3000 y 3001. Usar siempre `npm run db:*` desde `G:\Jauria`; nunca `supabase stop --all` ni comandos de Docker que afecten a otros proyectos.

`supabase/config.toml`:
- Apagados porque el prototipo no los usa: realtime, storage, edge functions y analíticas. Encender realtime cuando llegue el chat y storage cuando lleguen documentos o fotos.
- Nadie se registra por su cuenta (`[auth] enable_signup = false`). **No apagar `[auth.email] enable_signup`**: desactiva la entrada con email entera.
- Tras cambiar la configuración: `npm run db:stop` y `npm run db:start`.

## Usuarios de ejemplo

Contraseña común, solo local: `Jauria-local-2026`. En local, la pantalla «Entrar» trae botones que rellenan estos usuarios (no salen en una versión publicada).

| Email | Persona | Rol |
|---|---|---|
| `presidente@demo.test` | Ramón Ejemplo | Presidente |
| `junta@demo.test` | Lucía Prueba | Junta (secretaria) |
| `tesorero@demo.test` | Andrés Ficticio | Junta (tesorero) |
| `ruta@demo.test`, `ruta2@demo.test` | Marta Inventada, Paco Supuesto | Jefe de ruta |
| `socio@demo.test` … `socio4@demo.test` | Elena Muestra, Javi Figurado, Nuria Simulada, Toni Ensayo | Socio |
| `aspirante@demo.test`, `aspirante2@demo.test` | Carla Borrador, Dani Boceto | Aspirante |
| `simpatizante@demo.test` | Pepe Invitado | Simpatizante |
| `presidente@norte.test`, `socio@norte.test`, `socio2@norte.test` | Olga Modelo, Iván Patrón, Sara Plantilla | Segundo club |

Clubes: **Motoclub Demo** (`/c/demo`: 12 socios, 4 noticias, 3 salidas) y **Moto Club Ejemplo Norte** (`/c/ejemplo-norte`), que existe para comprobar que los clubes no se mezclan. `socio4@demo.test` lo usa la prueba de recorrido: no apuntarlo a nada en el seed. Las pruebas de base de datos cuentan filas del seed: si se cambia, revisarlas.

## Estructura

```
app/
  page.tsx                    Portada de Jauría (quien ya ha entrado va directo a su club)
  entrar/                     Entrada con email y contraseña
  instalar/                   «Cómo instalarla» (iPhone y Android)
  manifest.ts                 Manifest de la web instalable
  c/[club]/page.tsx           Web pública del club: portada, noticias públicas, salidas abiertas, «quiero unirme»
  c/[club]/(socios)/          Pantallas privadas (el layout exige sesión y pertenecer al club)
    inicio/                   Próxima salida y últimas noticias
    salidas/, salidas/[id]/   Lista y detalle con «me apunto» y quién va
    junta/                    Panel: nueva noticia, nueva salida, solicitudes y socios
components/                   ui/ (botón, tarjeta, campos, insignia) y piezas propias (formulario, tarjetas, barra inferior, marca)
lib/
  acciones.ts                 Acciones del servidor (entrar, salir, apuntarse, publicar…)
  sesion.ts                   Usuario, sus clubes y `exigirSocio`
  supabase/                   Clientes de Supabase (servidor y middleware)
  formato.ts, errores.ts, tipos.ts
public/                       icono.svg e iconos/ (PNG generados)
supabase/
  config.toml                 Proyecto y puertos propios
  migrations/                 1: tablas, funciones y reglas · 2: RLS y privilegios
  seed.sql                    Datos de ejemplo (ficticios)
  tests/                      Pruebas pgTAP
e2e/                          Prueba de recorrido (Playwright)
.claude/launch.json           Para abrir la app en el visor de Claude
```

## Base de datos

Una sola base para todos los clubes: cada tabla lleva `club_id` y la RLS separa un club de otro (mismo esquema que el multiempresa de Aeroscan, con «club» en lugar de «empresa»).

- Tablas: `clubes`, `perfiles`, `miembros` (un rol por persona y club), `permisos`, `permisos_rol` (reparto por club; se rellena solo al crear el club), `permisos_miembro` (ajuste por persona), `noticias` (`publica` o `socios`), `salidas`, `asistencias`, `solicitudes` («quiero unirme»).
- Roles (`rol_club`): presidente, junta, jefe_ruta, socio, aspirante, simpatizante.
- Permisos: `club.administrar`, `socios.gestionar`, `noticias.publicar`, `salidas.organizar`, `privado.ver`, `salidas.apuntarse`. El simpatizante no tiene ninguno.
- En la RLS: `club_id = any ((select private.clubes_con('permiso'))::uuid[])`. Las funciones de apoyo viven en el esquema `private` (`puede`, `clubes_con`, `mis_clubes`, `comparte_club`). Para la interfaz: `public.mis_clubes()` devuelve los clubes del usuario con su rol y sus permisos.
- `salidas.apuntados` lo mantiene un disparador; no se escribe a mano.
- Sin sesión (`anon`) solo se leen clubes activos, noticias públicas y salidas abiertas, y se puede insertar una solicitud.
- El perfil se crea solo al dar de alta un usuario en `auth.users` (nombre y moto de sus metadatos).

### Catálogo de errores (HINT)

`raise exception '<mensaje en español>' using hint = 'JAUxxx'`. La interfaz enseña el mensaje tal cual si el HINT empieza por `JAU` (`lib/errores.ts`).

| HINT | Regla |
|---|---|
| JAU010 | Un registro no puede pasar a otro club |
| JAU020 | No quedan plazas en la salida |
| JAU021 | La salida está cancelada |
| JAU022 | La salida ya ha pasado (ni apuntarse ni borrarse) |
| JAU023 | Las plazas no pueden quedar por debajo de los apuntados |
| JAU030 | Solo quien administra el club da o quita el cargo de presidente |
| JAU031 | El club no puede quedarse sin presidente |

## Convenciones

- Nombres en español y `snake_case` en la base de datos; tablas en plural.
- Reglas de negocio en Postgres (triggers y RPC); la interfaz solo las replica para avisar rápido.
- Cada cambio de base de datos: migración nueva en `supabase/migrations/` y sus pruebas en `supabase/tests/`. Mientras no haya datos reales se pueden retocar las dos existentes y hacer `npm run db:reset`.
- Datos de prueba siempre ficticios.
- Pensar primero en el móvil: botones grandes, letra de 16 px en los campos, menú abajo.
- Las fechas se enseñan siempre en hora peninsular (`lib/formato.ts`).
- Actualizar este fichero al cerrar cada fase.

## Sin comprobar todavía

- Instalarla de verdad en un iPhone y en un Android (hace falta publicarla con `https`; en local solo se ha comprobado que el manifest y los iconos se sirven bien).
- No hay service worker: la app instalada necesita conexión. Hará falta para los avisos push.
