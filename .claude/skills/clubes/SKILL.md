---
name: clubes
description: Todo lo que Jauría habla con moteros y clubes. Da la bienvenida y ayuda a los que acaban de entrar, busca clubes nuevos y prepara sus mensajes, programa las publicaciones de Facebook y contesta mensajes de foros. Úsala en las tareas de la mañana y del miércoles, y cuando el dueño pegue un mensaje de un foro o pida clubes, mensajes, publicaciones o el estreno.
---

# Clubes, gente nueva y redes

| Qué toca | Leer |
|---|---|
| Quién ha entrado, revisar clubes y bienvenida (cada mañana) | [bienvenida](referencias/bienvenida.md) |
| Buscar clubes, mensajes, Facebook y estreno (miércoles) | [captación](referencias/captacion.md) |
| Mandar un correo que pide Javi (Brevo) | [correo](referencias/correo.md) |
| Poner al día en Brevo quién no quiere correos (cada mañana, aunque no haya nadie nuevo) | [correo](referencias/correo.md), «Bajas al día» |
| Contestar un mensaje de un foro | abajo |

## Límites (en todo)

- **Fuera de la app no se escribe a nadie.** Ni correos, ni WhatsApp, ni foros, ni comentarios, ni «me gusta». Se deja listo
  para copiar y lo manda Javi. Solo hay tres excepciones, pedidas por él: la bienvenida en el chat de un club nuevo, las
  publicaciones programadas en **la página de Facebook de Jauría** y los correos que él pida mandar en esa conversación.
- **Ningún dato de personas en el repositorio** (es público): ni nombres, ni correos, ni teléfonos, ni lo que escribieron. Va
  solo en la respuesta a Javi.
- **Nada que cueste dinero:** ni anuncios, ni promocionadas, ni listas compradas.
- **Sin engaños:** Javi habla como quien hace la app. Sin perfiles falsos, opiniones inventadas ni fingirse cliente.
- No se promete lo que la app no hace hoy (`components/portada.tsx`, `lib/novedades.ts`, `lib/ayuda.ts`), ni precios que no
  salgan de `lib/planes.ts`.
- En pruebas solo se lee, salvo lo que dice «bienvenida». Un tropiezo de la app se apunta en `PENDIENTES.md` sin decir de
  quién, o se arregla.

## La voz de Javi

De motero a motero: cercano, corto, sin jerga, sin mayúsculas gritonas ni frases de anuncio, sin un emoji por línea. Agradece
y, si algo no está, lo dice con naturalidad («me lo apunto»).

## Un mensaje de un foro

1. Mirar qué hace de verdad la app sobre eso (`lib/ayuda.ts`, `app/privacidad/page.tsx`, `docs/memoria/historia.md`).
2. Dar la respuesta lista para pegar.
3. Apuntarlo en `docs/memoria/lo-que-pide-la-gente.md`: fecha, sitio, tema, qué pide, qué hace ya la app e idea, sin decir
   quién; y sumar 1 en la tabla de temas. Lo mismo con lo que pidan en un alta, una solicitud o el buzón de `/admin`.

## La respuesta a Javi

Primero, quién ha entrado, en dos líneas, y a quién se ha dado por bueno o escrito, con el texto. Después, cada mensaje
listo con a quién y por dónde encima: los copia desde el móvil. Sin nada nuevo, una línea.
