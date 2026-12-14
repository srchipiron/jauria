# Revisión de seguridad — 8/12/2026 (Toni Trampas)

Hecha sobre `desarrollo` (7d629bd, v0.73.2): código y base local. En pruebas, nada; en el sitio real, nada.
Ataques nuevos en `e2e/ataques/seguridad.spec.ts` (banco entero: 89 de 89 aguantan). Arreglos en la petición
`toni/seguridad-2026-12-08` (sin cambio de versión: no se nota fuera).

| # | Punto | Veredicto | Prueba y sitio |
|---|---|---|---|
| 1 | `/admin` protegido | Bien | Cada acción de `lib/acciones-admin.ts` pasa por `soyAdmin()` y la base repite la comprobación (`private.exigir_admin`, código del móvil). Revisada la petición #172: `reenviarInvitacionAdmin` comprueba `soyAdmin`, y la página `app/admin/clubes/[id]` solo lee enlaces tras `admin_invitaciones_presidente`, que también exige administración. |
| 2 | Claves fuera de lo que baja al móvil | Bien | Buscado en `.next/static` tras construir: solo la clave pública. Lo que usa la clave de servicio importa `server-only`. |
| 3 | Ver o tocar cosas de otro por su id | Bien | `seguridad.spec.ts`: alguien de otro club no lee ni cambia salida, inscripción, cuotas, invitaciones, ficha, ubicaciones, documentos ni asistencias; un socio no toca moto, perfil, datos reservados ni matrícula de otro. |
| 4 | Cantidades raras (negativas, enormes) | Bien | Plazas, precio y plazas de inscripción, cuota y acompañantes: la base las rechaza (`seguridad.spec.ts`). |
| 5 | Precios decididos por el servidor | Bien | Los planes salen de `lib/planes.ts` en el servidor; la suscripción solo la cambia administración (`admin_guardar_suscripcion`), probado desde un socio. |
| 6 | Pagos | Bien | Nadie se marca pagado: ni inscripción, ni cuota, ni suscripción sin la junta o la administración (`seguridad.spec.ts`). Cuando haya cobro en línea, el aviso de la pasarela tendrá que ir firmado y comprobarse en el servidor. |
| 7 | Invitaciones y pases de un solo uso | Bien | Invitación: código de 2 uuid, caduca y se gasta. Pase de ubicación (mig. 123): 32 bytes al azar, solo se guarda su huella (sha256) y caduca a las 14 h de la salida. |
| 8 | Papeles decididos por el servidor | Bien | Un socio no se da permisos, no cambia su papel, no se invita de presidente ni mete presidencia en un grupo (`seguridad.spec.ts`, `papeles.spec.ts`). |
| 9 | Frenos a repeticiones | Bien | Entrar (`intentos_entrada` + antirrobots), inscripciones de fuera, avisos, denuncias, motos, chat… (JAU044-048, 092, 114, 133) y los topes aguantan peticiones a la vez (`topes.spec.ts`). |
| 10 | Instrucciones metidas a una IA | No aplica | La app no usa IA. |
| 11 | Código colado en textos (XSS) | Bien | `dangerouslySetInnerHTML` solo con guiones fijos y el QR; correos, hojas y taller escapan el texto (`lib/correo/diseno.ts`, `lib/hoja-sin-cobertura.ts`, `lib/taller-escena.ts`). |
| 12 | Ficheros subidos | Arreglado | Fotos se rehacen con sharp; documentos y justificantes miran los primeros bytes. Los audios de voz solo miraban el tipo que decía el móvil: ahora también sus primeros bytes (`salidas/[id]/voz/route.ts`). |
| 13 | `.env` fuera de git (también en la historia) | Bien | `.gitignore` los deja fuera; buscada la historia entera sin claves; los flujos de GitHub no las enseñan. |
| 14 | Consultas a la base sin texto pegado | Bien | Todo va por supabase-js o funciones; solo `format(%I)` en migraciones viejas. Todas las `security definer` con `search_path` vacío; todas las tablas públicas con RLS. |
| 15 | Clubes privados | Arreglado | `inscripcion_estado` contaba la inscripción de un club privado a cualquiera (cifras, no nombres). Migración 127 + prueba pgTAP 111. |
| 16 | Datos sensibles | Bien | Teléfono, emergencia y matrícula aparte y por funciones; Mi taller solo su dueño (`seguridad.spec.ts`). |
| 17 | Ubicación en directo | Bien en la web | Solo la ven quienes van a la salida y caduca. En la app de Android queda un punto contado a Juanjo; se detallará con su arreglo. |
| 18 | Cabeceras de seguridad | Bien | `next.config.ts`: CSP, HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. |
| 19 | App de Android | Mejorable | Permisos justos; la pantalla de actualizar baja solo el APK fijo. Ver punto 17. |
| 20 | Invitar dos veces al mismo email | Arreglado (menor) | `crearInvitacion` comparaba con `ilike` (un `_` del email valía por cualquier letra); ahora igualdad exacta. |

## Lo que queda

- El punto de la app de Android (17): lo arregla quien lleve la app, con la propuesta mandada a Juanjo.
- Cobro en línea (punto 6): cuando se monte, aviso firmado de la pasarela.
