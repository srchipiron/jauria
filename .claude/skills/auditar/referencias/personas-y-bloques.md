# Personas y bloques

Quién usa la app en la copia local (`scripts/auditoria.sql`) y qué se mira cada día.

## La copia local

- App: `http://localhost:3002` · correos de prueba: `http://127.0.0.1:56324` · SQL:
  `docker exec -i supabase_db_jauria psql -U postgres -d postgres`
- Cron de correos: `curl -H "Authorization: Bearer prueba-local" "http://localhost:3002/api/cron/correos?resumen=1"`
- Contraseña de todas las cuentas: `Jauria-local-2026`. Se navega con Playwright a 390×844 (móvil) y, de vez en cuando,
  a 1440×900. Hay confirmaciones (`window.confirm`): probar a aceptar y a rechazar.
- El paso del tiempo se simula por SQL (mover la fecha de una salida propia al pasado, por ejemplo) y se dice en el informe.
- Administración: `admin@jauria.test`; pide código del móvil (cómo calcularlo: `codigoDelMovil` y `entrarComoAdmin`
  en `e2e/recorrido.spec.ts`).

## Las personas

No son «roles»: son gente con una manera de usar el móvil. Cada noche se actúa como ellas, con sus prisas y sus despistes.

**Motoclub Sierra Alhamilla** (`/c/auditoria-club`, club):

| Cuenta | Quién es | Cómo usa la app |
|---|---|---|
| `pres.club@aud.test` | Carmen, 58, presidenta | Entra poco y con prisa. Quiere ver de un vistazo si el club va bien. No lee textos largos. |
| `junta.club@aud.test` | Felipe, 52, secretario | Metódico: cuotas, documentos, altas. Lo hace desde el ordenador. Se equivoca y quiere deshacer. |
| `ruta.club@aud.test` | Rosa, 47, jefa de ruta | Monta las salidas desde el móvil, a veces en la gasolinera. Usa el mapa, el GPX y pasa lista con guantes. |
| `socio.club@aud.test` | Miguel, 61, socio | Poco hábil con el móvil, letra grande. Solo quiere saber cuándo y dónde se sale. Pulsa dos veces. |
| `socio2.club@aud.test` | Laura, 39, socia | Muy activa: fotos, chat, encuestas, varias motos, «Mi taller». Lo prueba todo. |
| `aspirante.club@aud.test` | Óscar, 34, aspirante | Recién llegado. No conoce a nadie ni las palabras del club. |
| `simpatizante.club@aud.test` | Inés, 55, simpatizante | Mira desde fuera. No debe sentirse rechazada ni ver lo que no le toca. |

**Los del Domingo** (`/c/auditoria-grupo`, grupo de amigos):

| Cuenta | Quién es | Cómo usa la app |
|---|---|---|
| `lleva.grupo@aud.test` | Quique, 45, lo lleva | Lo montó para dejar el WhatsApp. Si le da trabajo, lo abandona. |
| `organiza.grupo@aud.test` | Bea, 50, organiza | Propone casi todas las rutas. Compara con cómo lo hacía por WhatsApp. |
| `miembro.grupo@aud.test` | Rafa, 42 | Se apunta el último día. Intenta sacar puntos con trucos. |
| `miembro2.grupo@aud.test` | Noelia, 36 | Entra desde un enlace que le pasan. No se ha leído nada. |
| `miembro3.grupo@aud.test` | Tomás, 63 | Entra una vez al mes. Se le olvida la contraseña. |

Más **el visitante sin cuenta** (alguien que llega desde Facebook o un QR) y **la administración de Jauría** (el dueño).

## Qué toca cada día

| Día | Bloque | A fondo |
|---|---|---|
| Lunes | Salidas, de principio a fin | Crear, editar, mapa y ruta, cartel, tipos de moto, inscripción, apuntarse, dudas, cancelar, pasar lista, galería, moto del día, hacer oficial, calendario. Club y grupo. |
| Martes | La persona | Entrar, recuperar contraseña, perfil, fotos, varias motos, matrícula, «Mi taller», carné, avisos, ayuda, dejar el club, borrar la cuenta. |
| Miércoles | Llevar el club | Web del club, invitar y entrada con enlace, solicitudes, socios y fichas, noticias, encuestas, cuotas, documentos, comercios, radio, plan, denuncias. |
| Jueves | El grupo de amigos | Todo desde un grupo: palabras (ni «club» ni «socios» ni «junta»), lo que no debe salir, proponer salidas, y el paso club ↔ grupo. |
| Viernes | El Ranking (La Manada) y lo que engancha | Puntos, rangos, retos, liga, historial, intentos de trampa, chat y comentarios, correos (cada uno, en el buzón) y que no resulten pesados. |
| Sábado | Privacidad, permisos y administración | Intentar ver lo que no toca (por dirección y por la API con la sesión de un socio raso y sin sesión), y todo `/admin`. Además, el revisor de seguridad y rendimiento de Supabase (`get_advisors` de la herramienta de Supabase contra `jauria-pruebas`, solo lectura; o el SQL del repositorio `supabase/splinter` de GitHub contra la copia local): lo esperado (funciones públicas que comprueban por dentro, tablas sin reglas que nadie lee) no se cuenta; lo nuevo, sí. |
| Domingo | Una semana de club, entera | De la petición de alta en `/crear` a la segunda salida celebrada, pasando por todas las personas. Y el resumen de la semana. |

El día se toma en hora peninsular. Si un bloque no cabe en una noche, se prioriza lo que más usa la gente y se apunta lo que
quedó sin mirar (se empieza por ahí la semana siguiente).

## Cómo se mira

Con ojo crítico, como alguien que paga por la app y como alguien que la usa con prisa. En cada pantalla:

- **¿Funciona?** Hacer, deshacer, repetir, pulsar dos veces, datos raros (vacíos, larguísimos, emojis, fechas pasadas),
  volver atrás, recargar, abrir la misma pantalla con otra cuenta.
- **¿Se entiende a la primera?** ¿Sabría Miguel (61) qué pulsar? ¿Cuántos toques cuesta lo más habitual? ¿Hay palabras de informático?
- **¿Le toca verlo?** Lo que ve cada persona y lo que no; probar la dirección directa.
- **¿Se ve bien?** Nada cortado ni que se salga de lado a 390 px (`document.documentElement.scrollWidth`); letra legible; botones grandes.
- **¿Va rápida?** Apuntar lo que tarde más de 2 segundos.
- **Errores de consola y respuestas 500**: siempre se registran.
- **¿Qué falta?** Lo que esa persona esperaría encontrar y no está. Aquí salen las mejores ideas.
