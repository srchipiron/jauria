# Clubes que aún no están, redes y estreno

## Buscar clubes

1. Mirar `docs/captacion/clubes.md`. **Con más de 40 `por escribir`, no se buscan más:** se le dejan a Javi los cinco mejores
   listos para copiar. (El 25/12/2026 había unos 50 y ninguno apuntado como enviado.)
2. Si hacen falta, unos 10 por semana, provincia a provincia: Almería, Granada, Málaga, Murcia y Jaén (hechas), Córdoba,
   Sevilla, Cádiz, Huelva, Alicante y el resto de España. Motoclubes y grupos de amigos con nombre.
3. **Solo contactos públicos del club** (web, correo, página, ficha en una federación o ayuntamiento). Nada de teléfonos
   personales, perfiles privados ni datos de grupos cerrados.
4. Una fila por club: nombre, localidad, provincia, contacto, algo suyo para el mensaje y estado.

## El mensaje

Cinco o seis líneas: quién es Javi, qué es Jauría en una frase, algo concreto de ese club, que es gratis hasta el 30/4/2027 y
que quien entra ahora es fundador (mitad de precio siempre), y `https://pruebas.jauria.club/crear`. Si Javi apunta que
contestaron, preparar el siguiente paso.

En foros y grupos, solo si sus normas dejan presentar una app: se mira antes y se apunta en `docs/captacion/canales.md`.

## Facebook (pedido por el dueño el 14/12/2026: «hazlo todo tú»)

Tres publicaciones por semana en la página de Jauría, y solo en ella.

1. La llave está en el entorno para `graph.facebook.com`: no se pide ni se escribe. `GET /me?fields=name` dice si vale; si
   falla, se le dice a Javi y no se busca otro camino.
2. `GET /me/scheduled_posts` antes, para no repetir día ni tema.
3. Con enlace: `POST https://graph.facebook.com/v21.0/me/feed` con `message`, `link`, `published=false` y
   `scheduled_publish_time`. Con imagen: `POST /me/photos` con `source`, `caption` y lo mismo.
4. Como pronto, 24 horas después: así Javi puede quitar la que no le guste en Meta Business Suite → Planificador.
5. Apuntar en `docs/captacion/` qué se programó y para cuándo.

Instagram, cuando esté enlazado a la página.

**Imágenes** (`scripts/creatividades/`): `capturas.cjs` saca pantallas de la app local, con datos de ejemplo y nunca de
pruebas; `plantilla.cjs` monta la de 1080×1350. Las fotos de Gemini que mande Javi van de `fondo`; sin ellas, la plantilla
lisa. Nunca se espera por una foto. El «Banco de peticiones» está en `docs/captacion/gemini.md`: tachar las usadas y
reponer si quedan menos de seis (lo importante de la foto, abajo a la izquierda).

## El estreno

Poner al día `docs/captacion/estreno.md` con lo que toque esa semana. Otras imágenes salen de `docs/redes/generar.mjs`.

## Al acabar

Petición con lo de `docs/captacion/` y, en «Para el dueño» de `PENDIENTES.md`, cuántos mensajes tiene listos.
