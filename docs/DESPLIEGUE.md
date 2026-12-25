# Jauría · cómo se monta el sitio definitivo

Plan para tener, antes de que acabe 2026, el sitio **real** (el que usan los clubes y por el que se cobra), separado del sitio de **pruebas**, con un camino seguro para pasar los cambios de uno a otro. Precios consultados en noviembre de 2026, sin IVA.

## La recomendación en una frase

**Vercel Pro + Supabase Pro en Irlanda + correo con Brevo + dominio `jauria.club`.** Unos **47 $ al mes** al empezar y unos **55-70 $ al mes** con 100 clubes. Es lo que menos cambia respecto a lo que ya funciona en pruebas.

**Decidido el 25/11/2026 (con el dueño):** la app se queda en **Vercel**. Se comparó con Fly.io, Railway, Render, Cloudflare Workers, Netlify, un servidor propio en Hetzner, DigitalOcean y Google Cloud Run. Fly.io ahorraría unos 10 $/mes, pero obliga a mudar la app, no tiene Dublín (lo más cerca: Londres o Ámsterdam), subió la memoria un 20 % el 1/10/2026 y tuvo caídas largas en 2026. Vercel gratuito vale mientras no se cobre a nadie; **Vercel Pro desde el primer cobro (mayo de 2027)**, con tope de gasto de 40 $. Supabase Pro en cuanto entren socios reales.

## Los tres sitios

| Sitio | Para qué | Rama | Base de datos | Dirección | Datos |
|---|---|---|---|---|---|
| Ordenador del dueño | Construir y probar | — | Supabase local (Docker) | `localhost:3002` | Ficticios |
| **Pruebas** | Enseñar, probar en el móvil antes de publicar | `desarrollo` | Supabase **gratuito**, organización aparte (`jauria-pruebas`, ya existe) | `pruebas.jauria.club` | Ficticios |
| **Real** | Lo que usan los clubes | `main` | Supabase **Pro**, proyecto nuevo `jauria-real`, región **Irlanda (UE)** | `jauria.club` | Reales |

Un cambio siempre hace el mismo camino:

1. Ordenador.
2. `desarrollo`: pasan las comprobaciones y se publica solo en pruebas.
3. Visto bueno del dueño.
4. `main`: pasan las comprobaciones, el dueño aprueba en GitHub y se publica en el real.

Lo hace solo `.github/workflows/publicar.yml`, que lleva primero la base de datos y después la app. Para cambios grandes, antes se enciende **«En boxes»** (modo actualización, en `/admin`).

## Qué contratar y por qué

| Pieza | Elección | Coste | Por qué |
|---|---|---|---|
| Alojamiento de la app | **Vercel Pro** (1 asiento) | 20 $/mes, con 20 $ de uso incluidos y 1 TB de tráfico | Es donde ya está. El plan gratuito (Hobby) **no admite uso comercial**, así que hay que pasar a Pro antes de cobrar a un club. Las funciones de Vercel tienen que estar **en la misma región que la base de datos**: si no, cada pantalla tarda medio segundo o más (pasaba en pruebas, con la app en Washington y la base en Irlanda). `vercel.json` las pone en Dublín (`dub1`), así que **conviene crear también el proyecto real en Irlanda (eu-west-1)**: un solo ajuste para los dos sitios. Tope de gasto: 200 $; ponerlo en 50 $ y activar avisos. |
| Base de datos real | **Supabase Pro**, Irlanda | 25 $/mes (incluye 10 $ de cómputo, 8 GB de disco, 100 GB de fotos, copias diarias de 7 días) | Nunca se pausa, guarda copias y tiene correo propio por SMTP. La recuperación al minuto exacto (PITR, 100 $/mes) no compensa al principio. |
| Base de datos de pruebas | Supabase **gratuito**, en otra organización | 0 € | Si se metiera en la organización Pro costaría unos 10 $/mes. Ojo: se pausa tras una semana sin uso y se reactiva desde el panel. |
| Correo (contraseñas, avisos) | **Brevo**, plan gratuito (300 correos al día) | 0 €; unos 9 $/mes si hace falta más | Empresa francesa (UE) con SMTP estándar, que se conecta a Supabase sin código. Alternativa 100 % UE: Scaleway TEM. Resend gratis se queda en 100 al día, y eso se agota si una junta invita a todo el club de golpe. |
| Dominio | **`jauria.club`** en Porkbun o Cloudflare | Unos 16 $/año (primer año, unos 4 $) | Parece libre (comprobado en el registro de `.club`). **Comprarlo cuanto antes.** |
| Errores | Sentry, plan gratuito | 0 € | 5.000 errores al mes: avisa si algo falla a un socio. |
| Caídas | UptimeRobot o Better Stack, gratis | 0 € | Avisa al móvil si la web deja de responder. |
| Formularios públicos | Cloudflare Turnstile | 0 € | Freno contra robots en «Crea tu club» y «Quiero unirme» (pendiente de la auditoría). |
| Copia externa | `pg_dump` semanal desde GitHub a un almacén en la UE | 0-5 €/mes | Por si algún día falla el propio Supabase. |

**Total al empezar:** 20 $ (Vercel) + 25 $ (Supabase) + unos 1,5 $ (dominio) = **unos 47 $/mes**, más IVA.

## Los correos

- **Ya hecho en el código:**
  - «¿Se te ha olvidado la contraseña?» en «Entrar» (`/recuperar` → correo → `/auth/confirmar` → `/nueva-contrasena`).
  - Correos con la imagen de Jauría en `supabase/templates/`:
    - recuperar contraseña;
    - confirmar cambio de email;
    - confirmar email;
    - código de un solo uso.
  - Los enlaces funcionan aunque el correo se abra en otro móvil.
  - Un correo por minuto como mucho.
  - La pantalla nunca dice si un email existe.
  - En local los correos caen en el buzón de pruebas (`http://127.0.0.1:56324`).
- **Para la nube:**
  1. En Brevo, dar de alta el dominio `jauria.club` como remitente y poner en el DNS los registros que da (**SPF, DKIM y DMARC**). Sin ellos, los correos acaban en «no deseado».
  2. Remitente: `Jauría <no-responder@jauria.club>`.
  3. En Supabase (cada proyecto) > Authentication > Emails > SMTP: servidor `smtp-relay.brevo.com`, puerto 587, usuario y clave de Brevo. O con `supabase config push`, usando la sección `[auth.email.smtp]` de `config.toml` (la clave, en una variable de entorno).
  4. Pegar las plantillas de `supabase/templates/` en Authentication > Emails > Templates, o subirlas con `config push`.
  5. En Authentication > URL Configuration: «Site URL» = `https://jauria.club` (y en pruebas, la suya), y añadir `…/auth/confirmar` a las direcciones permitidas.
  6. **Entrar con Google** (15/12/2026; desde el mismo día el botón es el de Google y su ventana sale a nombre de Jauría: el cliente de Google necesita el sitio en «Orígenes autorizados de JavaScript» y el nombre «Jauría» en «Marca»): lo enciende el dueño en Authentication > Sign In / Providers > Google con la llave de su proyecto de Google Cloud «Jauria» (cliente web; origen `https://pruebas.jauria.club`, redirección `https://<ref>.supabase.co/auth/v1/callback`; en el real, los suyos). La app enseña el botón sola en cuanto está encendido (`lib/google.ts` mira `/auth/v1/settings`). **Ojo con `config push`:** `config.toml` no lleva Google, y subirlo tal cual podría apagarlo; antes, añadir `[remotes.pruebas.auth.external.google]` con `enabled = true` y la llave en variables de entorno.

## Paso a paso (lo que hace el dueño y lo que hace Claude)

Las cuentas, pagos y contraseñas las pone **el dueño**. Claude prepara todo lo demás y lo comprueba.

1. **Dominio** (dueño, 10 min): comprar `jauria.club` en Porkbun o Cloudflare.
2. **Vercel Pro** (dueño, 5 min): pasar la cuenta a Pro y poner el tope de gasto en 50 $.
   - **Claude:** crear el entorno real en el proyecto, poner las variables de cada entorno (incluida `NEXT_PUBLIC_ENTORNO=real` y `NEXT_PUBLIC_SITE_URL=https://jauria.club`) y conectar `jauria.club` y `pruebas.jauria.club`.
3. **Supabase real** (dueño, 10 min): nueva organización «Jauría» en plan Pro (y pasar el proyecto de pruebas a otra organización gratuita, o dejarlo donde está si ya lo estaba) y proyecto `jauria-real` en **Irlanda (eu-west-1)**, la misma región que pruebas. Guardar la contraseña de la base de datos en el gestor de contraseñas.
   - **Claude:** aplicar todas las migraciones, sin datos de ejemplo. Comprobar la configuración de Auth:
     - registro libre apagado;
     - contraseña de 8 como mínimo;
     - «Secure password change»;
     - límites de ritmo.
4. **Correo** (dueño, 20 min): cuenta en Brevo, dar de alta el dominio y copiar los registros DNS.
   - **Claude:** conectar el SMTP en los dos proyectos, subir las plantillas y probar un «he olvidado mi contraseña» de verdad.
5. **Publicación automática** (dueño, 10 min): en GitHub, crear los secretos que pide `publicar.yml` y, en Settings > Environments > «real», marcar que el dueño apruebe cada publicación.
   - **Claude:** crear la rama `main` y comprobar que una subida llega sola a pruebas y, con aprobación, al real.
6. **Segundo paso del dueño** en la administración del sitio real (dueño, 2 min, con el móvil).
7. **Parte legal** (dueño con Claude): aviso legal, política de privacidad (incluida la ubicación en directo), cookies y contrato de encargado del tratamiento con cada club. Hace falta el nombre o razón social y el NIF de quien vende Jauría. **Sin esto no debe entrar ningún club con datos reales.**
8. **Buscadores** (Claude, al encender el real): `pruebas.jauria.club` deja de estar en Google. En `app/robots.ts`,
   con `NEXT_PUBLIC_ENTORNO !== "real"` devolver `disallow: "/"`, y añadir `robots: { index: false }` al marco cuando
   no sea el real (si no, Google ve las dos como copias). El dueño da de alta `jauria.club` en Search Console (si ya
   tiene la propiedad de dominio, solo enviar `https://jauria.club/sitemap.xml`).
9. **Primer club real:** Sabinal (o «Pá onde vamos?»), con la invitación de su presidente.

Pasos 1-6: una tarde. Paso 7: un par de días de revisión.

## Vercel por su API (25/12/2026)

Javi quiere que Claude lleve Vercel solo. La llave la pone el entorno para `api.vercel.com` (nunca por el chat ni en un fichero):

- `curl -s "https://api.vercel.com/v9/projects?teamId=…"`, sin cabecera de clave. Los identificadores se sacan de `/v2/teams` y
  `/v9/projects?teamId=…`; todo lo demás lleva `teamId`.
- **Variables:** `/v10/projects/<proyecto>/env`. Mirar nombres, sí; los valores no se enseñan ni se copian. Las «sensitive» no se
  pueden leer. Un cambio no vale hasta volver a publicar (`publicar.yml`, a mano).
- **Publicaciones y errores:** `/v6/deployments?projectId=…` y `/v3/deployments/<id>/events`.
- Publicar sigue siendo cosa de `publicar.yml` (primero la base, luego la app), no de la API.
- Sin Javi, nunca: pagos, plan, dominios, miembros, borrar el proyecto o el sitio real. Una clave nueva de otro servicio la pega
  él en Vercel: por aquí no hay forma de recibirla sin verla.

## Para el sitio real, sacado de GitHub (2/12/2026)

Herramientas gratuitas que conviene usar al montar el sitio real o la app de tiendas (búsqueda hecha por Claude; solo se miró la descripción de cada proyecto, no su código):

- **Mapas:** OpenFreeMap (`hyperknot/openfreemap`): teselas de OpenStreetMap gratis, sin clave y sin límite de uso declarado. Son vectoriales: hay que pasar de Leaflet raster a MapLibre (o su puente para Leaflet). Sustituye a las teselas públicas de OSM, que no admiten mucho tráfico.
- **Avisos con la app cerrada (hecho, v0.65.0, migración 115):** `web-push` con claves VAPID propias que la app crea la primera vez y guarda en la caja fuerte (Vault) de cada base. **En el sitio real, tras la primera publicación:** `select vault.create_secret('https://jauria.club/api/avisos/empujar', 'avisos_url');` en su base (sin eso, la cola se llena y no sale nada). En iPhone solo llegan con la app instalada.
- **App de tiendas:** `capacitor-community/background-geolocation` (ubicación en segundo plano, MIT). Evitar la de Transistor Software: sus versiones de Android son de pago.
- **Seguridad:** encender en Supabase Pro la protección de contraseñas filtradas.

