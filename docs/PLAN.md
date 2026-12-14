# Jauría · la app de tu motoclub

Plan de la primera versión. Escrito el 23/11/2026 a partir de la investigación de mercado y de las decisiones tomadas ese día.

## Qué es

Una herramienta para que un motoclub de 20 a 150 socios lleve el club desde un solo sitio: web pública, espacio privado de los socios, roles, noticias, chat y salidas. Cada club la administra por su cuenta.

- **Marca:** Jauría (se juega con la «ía» del final: Jaur**ía**).
- **Lema:** «la app de tu motoclub».
- **Dirección:** `jauria.club`; cada club en `nombre.jauria.club` (dominio propio como extra).
- **Club piloto:** Sabinal (Almería).

## Decisiones tomadas

| Decisión | Estado |
|---|---|
| Nombre Jauría, lema y dirección | Decidido |
| Primero web instalable; después envoltorio para las tiendas (Google Play y App Store) | Decidido |
| Club piloto: Sabinal (Almería) | Decidido |
| Proyecto propio, en `G:\Jauria` | Decidido |
| Alcance de la primera versión (abajo) | Propuesto, pendiente de lo que cuente Sabinal |
| Precios (abajo) | Propuesto |
| Tecnología (abajo) | Propuesto |

## Comprobaciones del nombre (23/11/2026)

- Dominios `jauria.club`, `jauria.app`, `jauria.es` y `jauria.ai`: no existían ese día (consulta DNS). `jauria.com` está ocupado. **Sin comprar todavía.**
- Marcas (TMview): 54 marcas con «jauria», todas en América salvo una francesa sin relación; ninguna en España ni en la Unión Europea. Hay una «JAURIA MC» en México. TMview es orientativo; si el producto arranca, registrar la marca en la OEPM.
- «Uves» se descartó: ya existe UVES, una app española de compraventa de equipamiento para moteros (`uves.app`).

## Competencia

**Directa (hecha para motoclubs)**

| | Two Wheels Collective | MyClubControl | RumbleSeat |
|---|---|---|---|
| Origen | Parece francés | EE. UU. | EE. UU. (clubes de coches, adaptado) |
| Español | Sí | No consta | No consta |
| App móvil | Android; iPhone dudoso | iOS y Android | Solo web, que conste |
| Web pública del club | No consta | Página en su directorio | Sí, con dominio propio |
| Chat | No (dicen que se use WhatsApp) | Sí | No consta |
| Cuotas | Solo control | Cuotas y tesorería | Cobro en línea |
| Mapa en directo | No consta | No consta | No consta |
| Precio | 20 €/mes (30 socios), 45 €/mes (100) | 490-1.490 $/año | Gratis con 4,9 % o 59 $/mes con 1 % |

**Alrededor**
- Salidas en grupo: Cardo Ride (antes RISER), calimoto, WolfPack, REVER, Detecht. Resuelven la salida, no el club.
- Redes moteras: RocKr (española), Tonit. El club no administra nada.
- Gestión de asociaciones en España: Berrly (420 €/año, socios ilimitados). Sin nada de motos.
- Gratis: Spond (vive de la comisión por cobro), WhatsApp y Facebook. **WhatsApp es el rival de verdad.**

**Hueco:** nadie junta web pública + app + chat + rutas en español, y ninguna herramienta de club ofrece mapa en directo.

## Primera versión

| Entra | Se deja para después |
|---|---|
| Web pública del club | Cobro de cuotas e inscripciones en línea |
| Espacio privado del club (web instalable) | Mapa en directo durante la salida y botón SOS |
| Roles y permisos | Capítulos (clubes con varias sedes) |
| Noticias con aviso al móvil | Votaciones y asambleas |
| Chat general, por grupos y por salida | Patrocinadores y descuentos |
| Salidas y eventos con «me apunto» y ruta GPX | Tienda de merchandising |
| Socios, carné con QR y control de cuotas (apuntar quién ha pagado) | Garaje y mantenimiento de la moto |
| Documentos del club (estatutos, actas) | App propia con el nombre del club |

Si Sabinal está contento con WhatsApp, la primera versión puede salir sin chat y centrarse en salidas, avisos y socios.

## Roles

| Rol | Qué puede hacer |
|---|---|
| Presidente (administrador) | Todo: ajustes del club, roles, web, dar de baja |
| Junta (secretario, tesorero) | Socios, cuotas, noticias, documentos |
| Jefe de ruta | Crear y editar salidas, subir rutas, pasar lista |
| Socio | Ver todo lo privado, apuntarse, chatear, proponer salidas |
| Aspirante | Como el socio, sin documentos internos ni chat de junta |
| Simpatizante | Solo noticias y salidas abiertas |

Cada club puede renombrar los roles y ajustar permisos por persona.

## Pantallas

**Socio (móvil)**
- Inicio: últimas noticias y la próxima salida.
- Salidas: calendario; detalle con punto de encuentro, hora, ruta en el mapa, quién va y su chat.
- Chat: general, grupos y privados; con denunciar y bloquear (lo exigirá Apple).
- Socios: directorio con moto y cargo.
- Mi perfil: datos, moto, contacto de emergencia y carné con QR.
- Cómo instalarla: paso a paso para iPhone (Compartir → «Añadir a pantalla de inicio») y Android.

**Junta (panel)**
- Socios: altas por invitación o QR, solicitudes de la web, bajas.
- Cuotas: quién ha pagado este año y quién no.
- Noticias: redactar, pública o solo socios, quién la ha leído.
- Salidas: crear, subir GPX, plazas, lista de asistencia.
- Web del club: logo, colores, textos, galería.
- Roles y ajustes.

**Web pública del club**
- Portada, noticias públicas, calendario de salidas abiertas, galería y «quiero unirme».

## Inteligencia artificial (guiño del nombre, no la promesa principal)

Por orden de utilidad:
1. Resumen del chat: «qué me he perdido».
2. Preguntas rápidas: próxima salida, quién va, si he pagado la cuota.
3. Redactar por la junta: noticia de la salida, crónica, cartel.
4. Proponer rutas.
5. Recordatorios ya escritos (cuotas sin pagar, ITV que caduca).

Cuesta dinero por uso: solo en planes de pago o con tope mensual. No entra en la primera versión.

## Precio propuesto

| Plan | Socios | Precio |
|---|---|---|
| Gratis | Hasta 15 | 0 € (sin web pública) |
| Club | Hasta 50 | 19 €/mes o 190 €/año |
| Club grande | Hasta 150 | 39 €/mes o 390 €/año |
| A medida | Más de 150, varias sedes, dominio o app propia | Presupuesto |

Con cobros en línea, más adelante, una comisión pequeña por operación.

**Actualizado el 25/11/2026 (plan de negocio aprobado):** gratis para todos hasta el 30/04/2027. Desde el 1/05/2027 se cobra al club una vez al año por Bizum (190 € / 390 €), sin alta de autónomo el primer año. Los clubes que entren antes son fundadores y pagan la mitad mientras sigan. Detalle en el documento «Jauría · Proyecto de negocio» y en `lib/planes.ts`.

**Actualizado el 8/12/2026 (estudio de precios, aprobado por el dueño):** precios rebajados para que cualquier club pueda
pagarlos (unos 2 € por persona y año o menos) y siga siendo rentable (gastos de unos 650-750 € al año; se cubren con
unos 15 clubes pagando). Gratis hasta 15; **Grupo** 39 €/año (grupos de amigos de hasta 50, plan nuevo); Club 99 €/año
(hasta 50); Club grande 199 €/año (hasta 150); A medida. Fundadores: la mitad (19, 49 y 99 €). Solo precio al año.

## Tecnología propuesta

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui; Supabase (Postgres, Auth, Storage, Realtime para el chat).
- Una sola base de datos para todos los clubes: `club_id` en cada tabla, RLS por club y roles y permisos por club.
- Reglas en Postgres (triggers y RPC), no en la interfaz.
- Web instalable (manifest, service worker, avisos push). Pensada para móvil desde el principio y sin depender de cosas que solo hace el navegador, para que el envoltorio de tiendas (Capacitor) sea barato.
- Interfaz en español. Preferencia del dueño: cuantos menos clics mejor; nada escondido en desplegables.

## Condicionantes

- **Tiendas:** una sola app para todos los clubes (Apple rechaza apps clonadas de plantilla, norma 4.2.6) y tampoco acepta una web metida en una caja sin nada propio del móvil: para entonces, avisos y mapa en directo.
- **Chat:** poder denunciar contenido, bloquear usuarios y retirar lo denunciado.
- **RGPD:** ubicación en directo y datos médicos con consentimiento claro y posibilidad de apagarlos.
- **iPhone:** los avisos solo llegan si la web está añadida a la pantalla de inicio.

## Orden de trabajo

1. Hablar con Sabinal: cuántos socios, cómo se organizan hoy, qué les da más guerra, quién decide.
2. Base: clubes, socios, roles y permisos.
3. Prototipo para enseñar a la junta: portada del club, noticias, una salida con «me apunto» y la pantalla de instalar.
4. Completar la primera versión según lo que diga Sabinal.
5. Piloto con Sabinal; después, dos o tres clubes de la zona.
6. Envoltorio para tiendas, cobros y mapa en directo.

## Riesgos

- Que sigan en WhatsApp: si el chat no convence, la app no se abre.
- Moderar el contenido denunciado es trabajo del dueño del producto, no del club.
- Clubes con poco dinero: un solo club piloto pule la app, pero no demuestra que otros pagarían.

## Pendiente del dueño

- Comprar los dominios.
- Respuestas de Sabinal.
