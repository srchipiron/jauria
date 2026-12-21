# Revisión de seguridad a fondo — 21/12/2026

Pedida por el dueño («Quiero que no me hackeen la aplicación», con 25 puntos). Hecha sobre `desarrollo` (v0.89.55):
código, base local, la base de pruebas (solo lectura: revisor de Supabase y consultas) y la web de pruebas desde fuera.
Arreglos en la v0.89.56 (migración 168). Sigue a la de Toni Trampas del 8/12 (`seguridad-2026-12-08.md`).

| # | Punto | Veredicto | Qué se miró y dónde |
|---|---|---|---|
| 1 | Autenticación sólida | Bien, mejorado | Supabase Auth; entrar frenado a 5 fallos por cuenta y 20 por conexión en 15 min (`entrada_permitida`); código del móvil opcional y obligatorio en la administración (también en la base: `pgrst.db_pre_request`, JAU157); registro libre cerrado. **Nuevo:** contraseñas flojas o filtradas fuera (punto 5). |
| 2 | Claves API fuera | Bien | En lo que baja al móvil solo está la clave pública (buscadas la de servicio y la del almacén en `.next/static`: 0). Lo que usa claves importa `server-only`. |
| 3 | Base de datos protegida | Bien | Todas las tablas con RLS; ninguna escritura para `anon`; las 180 funciones `security definer` con `search_path` vacío; todas las `admin_*` llaman a `exigir_admin`; las de solo servidor sin permiso para `anon` ni `authenticated` (comprobado en pruebas). Tiempos máximos por papel (3 s / 8 s). |
| 4 | Https forzado | Bien | http → 308 a https; HSTS de dos años con subdominios. |
| 5 | Contraseñas con hash | Bien, mejorado | bcrypt en Supabase, nunca en claro. **Nuevo** `lib/contrasenas.ts`: fuera las de siempre, las repetidas, las que llevan el email y las filtradas (Have I Been Pwned por rango, gratis). En las 5 acciones que ponen contraseña. |
| 6 | Validar en servidor | Bien | Reglas en Postgres (disparadores, funciones, `check`); las acciones validan otra vez. Banco de ataques: 186 de 186. |
| 7 | Protección XSS | Bien | React escapa; `dangerouslySetInnerHTML` solo con guiones fijos, JSON-LD escapado y QR del servidor; CSP con `script-src-attr 'none'`, `object-src 'none'`, `frame-ancestors 'none'`. Pendiente de antes: quitar `'unsafe-inline'` (pide nonces). |
| 8 | Vigilar actividad rara | **Nuevo** | `admin_vigilancia()` y en la portada de la administración: fallos al entrar, frenados, peor cuenta y conexión del día, cuentas nuevas, errores; aviso arriba si algo es raro. Ya había registro de lo que hace la administración e intentos fallidos. |
| 9 | Blindar rutas admin | Bien | `/admin` da 404 sin sesión; cada acción pasa por `soyAdmin()` y la base repite (`exigir_admin`, con código del móvil). Probado sin sesión, socio, presidencia, quien lleva un grupo y administración sin código. |
| 10 | Consultas parametrizadas | Bien | Todo por supabase-js o funciones. El único filtro armado con texto (buscador de la portada, `.or(...)`) limpia antes todo lo que no sea letra, número, espacio, punto, apóstrofo o guion. |
| 11 | Variables de entorno | Bien | `.env*` fuera de git; `.env.example` sin valores; la construcción falla si faltan las claves públicas. |
| 12 | Límite de peticiones | Bien | Entrar, unirse, enlaces, chat, denuncias, avisos, métricas (300/10 min por persona), inscripciones… con su tope en la base (JAU044-048, 092, 114, 133) y probado a la vez (`topes.spec.ts`). Un cortafuegos de Vercel con límites es de pago (hucha). |
| 13 | CORS restringido | Bien | Ninguna ruta manda `Access-Control-Allow-Origin`: el navegador no deja leer nada desde otra web. |
| 14 | Cabeceras de seguridad | Bien | CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, sin `X-Powered-By`. Comprobadas en pruebas. |
| 15 | Cookies seguras | Mejorado | `SameSite=Lax` ya; **nuevo** `Secure` cuando va por https (`lib/supabase/cookies.ts`). No pueden ser `HttpOnly`: las lee el chat y el código del móvil en el navegador. |
| 16 | Protección CSRF | **Arreglado** | Las acciones de Next ya miraban el origen, pero las rutas propias (`/api/*`, voz, radio…) no. **Nuevo** en `middleware.ts`: 403 a todo envío con `Origin` de otra web o «null». |
| 17 | Enlaces que caducan | **Arreglado** | Invitaciones, pases de ubicación y radio, recuperar contraseña y confirmar correo ya caducaban. El enlace de entrada del club valía para siempre: **ahora 90 días** y se alarga con un botón. El del carné y el de darse de baja de correos no caducan a propósito (el carné se enseña impreso; la baja tiene que funcionar siempre y no da acceso). |
| 18 | Límite de archivos | Bien | 4 MB por envío; fotos 4 MB y rehechas con sharp; como mucho 6 por envío; voz 600 KB; GPX 8 MB; tipos comprobados por sus primeros bytes; almacén de Supabase con 4 MB y lista de tipos. |
| 19 | Precios en servidor | Bien | `lib/planes.ts` en el servidor; la suscripción y los pagos solo los cambia la administración (`admin_guardar_suscripcion`, `admin_apuntar_pago`). |
| 20 | Sin modo depuración | Bien | Construcción de producción; sin mapas de código (`.map` da 403); los errores no enseñan detalles; sin `console.log`. |
| 21 | Dependencias al día | **Arreglado** | `next` 15.5.29 → 15.5.31 y `postcss` de Next forzado a 8.5.x (tenía 4 avisos, uno alto): `npm audit` a cero. **Nuevo** paso en las comprobaciones: falla si aparece un fallo alto en lo que usa la app. |
| 22 | Fuera paquetes inútiles | Bien | Las 21 librerías de la app se usan todas. |
| 23 | Archivos expuestos | Bien | `/.env`, `/.git/config`, `package.json`, `next.config.ts`, el seed y `.vercel` dan 404 en pruebas. En `public/` solo iconos, el APK, `sw.js` y la clave de IndexNow (pública por diseño). |
| 24 | Secretos en git | Bien | Buscada la historia entera: ni claves de servicio, ni de Brevo, R2, Cloudflare, Google ni almacenes de firma. El repositorio es **público**: ver «Lo que queda». |
| 25 | Revocar claves | No hace falta | No se ha encontrado ninguna clave a la vista. Cómo hacerlo si un día pasa: en el informe para el dueño. |

Además: el cron de correos compara su clave sin dar pistas por el tiempo (`timingSafeEqual`).

## Pruebas

- Base de datos: 1.508 de 1.508 (nueva `150_enlace_que_caduca_y_vigilancia`, 10).
- Banco de ataques: 186 de 186, con 16 nuevos en `e2e/ataques/seguridad-2026-12-21.spec.ts`.
- Recorrido en móvil: invitaciones, enlace de entrada, contraseñas y administración (27 pruebas) en verde.
- Contraseña filtrada de verdad («iloveyou2») rechazada contra Have I Been Pwned; una buena, aceptada.

## Lo que queda (no se puede desde aquí)

- GitHub (el repositorio es público): encender «Secret scanning» y «Push protection», «Dependabot alerts», y una regla
  que no deje forzar ni borrar `desarrollo` ni `main`. Las sesiones no pueden cambiar ajustes del repositorio.
- Supabase: la protección de contraseñas filtradas de Supabase y un dominio propio son de pago; la app ya hace lo primero.
- Los ajustes de Auth de pruebas (longitud mínima, ritmos) no se pueden leer desde aquí: conviene que el mínimo sea 8,
  como en `supabase/config.toml`.
- Quitar `'unsafe-inline'` de la CSP (pendiente de antes).
