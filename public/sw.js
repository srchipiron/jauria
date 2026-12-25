// Jauría · ayudante del navegador (service worker). Lo mínimo para que la app instalada (y la de las tiendas) no
// enseñe la página de error del navegador sin conexión: si una pantalla no se puede cargar, sale «Sin conexión».
// La única excepción son las hojas de ruta para ir sin cobertura (v0.64.17): las guarda el móvil de quien va a una
// salida (components/guardar-sin-cobertura.tsx, en la caché «jauria-hojas») y, sin red, se enseñan en vez de la ficha
// o del modo en ruta de esa salida. Todo lo demás va siempre a la red, como sin él.
// Y los avisos con la app cerrada (v0.65.0, migración 115): el aviso solo trae el club; aquí se pregunta qué hay sin
// ver (con la sesión de este móvil) y se enseña en la pantalla. Tocarlo abre la app donde toca.
// Al cambiar este fichero, subir VERSION para que los móviles tiren lo guardado antes (las hojas no se tiran).
const VERSION = "jauria-5";
const HOJAS = "jauria-hojas";
const SIN_CONEXION = "/sin-conexion";
const GUARDADO = [SIN_CONEXION, "/icono.svg", "/iconos/icono-192.png"];
// La ficha de una salida, su modo en ruta o su hoja: con su hoja guardada, se enseña esa.
const DE_UNA_SALIDA = /^(\/c\/[^/]+\/salidas\/[0-9a-f-]{36})(?:\/en-ruta|\/hoja)?\/?$/;

// Los estilos de «Sin conexión» (sin ellos, la pantalla sale en blanco y negro sin red): los que pida su página.
const ESTILOS = /\/_next\/static\/css\/[^"']+\.css/g;

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(VERSION).then(async (cache) => {
      await cache.addAll(GUARDADO);
      const pagina = await cache.match(SIN_CONEXION);
      if (!pagina) return;
      const html = await pagina.text();
      await cache.addAll([...new Set(html.match(ESTILOS) ?? [])]).catch(() => undefined);
      // Se guarda quieta: sin el código de la app, que sin red solo cargaría a medias (y saldría «Algo ha fallado»).
      // Queda el trozo que pinta las hojas guardadas, que va dentro de la página.
      const quieta = html.replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, "").replace(/<script\b[^>]*>self\.__next_f[\s\S]*?<\/script>/g, "");
      await cache.put(SIN_CONEXION, new Response(quieta, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION && c !== HOJAS).map((c) => caches.delete(c))))
      // Las pantallas se piden a la vez que se despierta este ayudante, y no después (en un móvil son décimas en cada arranque).
      .then(async () => {
        const adelanto = self.registration.navigationPreload;
        if (!adelanto) return;
        await adelanto.enable();
        // «jauria-directo»: este ayudante sabe leer a qué club ir (miInicio), y el servidor no se molesta en contestar «/».
        if (self.cookieStore) await adelanto.setHeaderValue("jauria-directo");
      })
      .catch(() => undefined)
      .then(() => self.clients.claim()),
  );
});

async function sinRed(peticion) {
  const salida = new URL(peticion.url).pathname.match(DE_UNA_SALIDA);
  if (salida) {
    const cache = await caches.open(HOJAS);
    const hoja = await cache.match(`${salida[1]}/hoja`);
    // Lleva teléfonos: pasada la salida, ya no se enseña.
    if (hoja && new Date(hoja.headers.get("X-Jauria-Hasta") ?? 0).getTime() >= Date.now()) return hoja;
    if (hoja) await cache.delete(`${salida[1]}/hoja`);
  }
  return (await caches.match(SIN_CONEXION)) ?? Response.error();
}

/** Quita del GPX lo que no es el trazado (alturas, horas, pulsaciones…), que es casi todo lo que pesa. */
async function mandarRuta(peticion) {
  const copia = peticion.clone();
  try {
    const datos = await peticion.formData();
    const gpx = datos.getAll("gpx").find((f) => typeof f === "object");
    if (!gpx || gpx.size < 3.5 * 1024 * 1024) return await fetch(copia);
    const xml = (await gpx.text())
      .replace(/<((?:[\w.-]+:)?(?:ele|time|speed|course|hdop|vdop|pdop|sat|fix|cmt|desc))\b[^>]*>[^<]*<\/\1>/gi, "")
      // Dentro de un punto grabado, los añadidos son sensores; en una ruta de Garmin traen el camino y se dejan.
      .replace(/(<trkpt\b[^>]*>)\s*<extensions>[\s\S]*?<\/extensions>/gi, "$1")
      .replace(/>\s+</g, "><");
    datos.delete("gpx");
    datos.append("gpx", new File([xml], gpx.name, { type: "application/gpx+xml" }));
    return await fetch(peticion.url, { method: "POST", body: datos, credentials: "same-origin" });
  } catch {
    return Response.redirect("/compartir-ruta", 303);
  }
}

/** Al abrir la app («/»), el inicio del último club de este móvil: se va derecho, sin esperar a que el servidor lo diga.
 *  La cookie la pone y la quita la app (components/club-de-arranque.tsx); quién puede verlo lo decide el servidor. */
async function miInicio(peticion) {
  const { pathname, search } = new URL(peticion.url);
  if (pathname !== "/" || search || peticion.method !== "GET" || !self.cookieStore) return null;
  const club = (await self.cookieStore.get("jauria_club").catch(() => null))?.value;
  return club && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(club) ? `/c/${club}/inicio` : null;
}

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  // Los estilos guardados, solo si no hay red (con red, los de siempre).
  if (peticion.method === "GET" && new URL(peticion.url).pathname.startsWith("/_next/static/css/")) {
    evento.respondWith(fetch(peticion).catch(() => caches.match(peticion).then((r) => r ?? Response.error())));
    return;
  }
  // Un GPX grande compartido desde otra app: el servidor no admite más de 4 MB, así que se aligera antes de mandarlo.
  if (peticion.method === "POST" && new URL(peticion.url).pathname === "/compartir-ruta/recibir") {
    evento.respondWith(mandarRuta(peticion));
    return;
  }
  // Solo las pantallas (navegar); fotos, datos y lo demás, como si no existiera.
  if (peticion.mode !== "navigate") return;
  evento.respondWith(
    (async () => {
      try {
        const inicio = await miInicio(peticion);
        if (inicio) return Response.redirect(inicio, 302);
        // Lo que ya venía de camino; si el navegador no sabe adelantarlo, se pide ahora.
        const adelantada = await evento.preloadResponse;
        return adelantada && adelantada.status !== 204 ? adelantada : await fetch(peticion);
      } catch {
        return sinRed(peticion);
      }
    })(),
  );
});

self.addEventListener("push", (evento) => {
  let club = null;
  try {
    club = evento.data?.json()?.club ?? null;
  } catch {
    club = null;
  }
  if (!club || !/^[a-z0-9-]+$/.test(club)) return;
  evento.waitUntil(
    (async () => {
      // Si la app está a la vista, ya lo enseña ella (la campana y los números): no hace falta otro aviso.
      const abiertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (abiertas.some((c) => c.visibilityState === "visible" && c.focused)) return;
      let movil = null;
      try {
        const r = await fetch(`/c/${club}/avisos/lista?para=movil`, { cache: "no-store", credentials: "same-origin" });
        if (r.ok) movil = (await r.json()).movil;
      } catch {
        movil = null;
      }
      // Sin respuesta (sin sesión, sin red un momento o ya visto): un aviso corto igualmente. Los móviles quitan los
      // avisos a quien recibe uno y no lo enseña.
      if (!movil) movil = { titulo: "Jauría", cuerpo: "Hay algo nuevo para ti.", url: `/c/${club}/avisos` };
      if (movil.cuantos && self.navigator.setAppBadge) self.navigator.setAppBadge(movil.cuantos).catch(() => undefined);
      await self.registration.showNotification(movil.titulo, {
        body: movil.cuerpo,
        tag: `club-${club}`,
        renotify: movil.insiste === true,
        icon: "/iconos/icono-192.png",
        badge: "/iconos/icono-192.png",
        lang: "es",
        data: { url: movil.url },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data?.url || "/", self.location.origin);
  if (destino.origin !== self.location.origin) return;
  evento.waitUntil(
    (async () => {
      const abiertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const una = abiertas.find((c) => new URL(c.url).origin === self.location.origin);
      if (una) {
        await una.focus();
        return una.navigate(destino.href).catch(() => undefined);
      }
      return self.clients.openWindow(destino.href);
    })(),
  );
});
