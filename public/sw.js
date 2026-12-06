// Jauría · ayudante del navegador (service worker). Lo mínimo para que la app instalada (y la de las tiendas) no
// enseñe la página de error del navegador sin conexión: si una pantalla no se puede cargar, sale «Sin conexión».
// La única excepción son las hojas de ruta para ir sin cobertura (v0.64.17): las guarda el móvil de quien va a una
// salida (components/guardar-sin-cobertura.tsx, en la caché «jauria-hojas») y, sin red, se enseñan en vez de la ficha
// o del modo en ruta de esa salida. Todo lo demás va siempre a la red, como sin él.
// Al cambiar este fichero, subir VERSION para que los móviles tiren lo guardado antes (las hojas no se tiran).
const VERSION = "jauria-2";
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
      .then(() => self.clients.claim()),
  );
});

async function sinRed(peticion) {
  const salida = new URL(peticion.url).pathname.match(DE_UNA_SALIDA);
  if (salida) {
    const hoja = await (await caches.open(HOJAS)).match(`${salida[1]}/hoja`);
    if (hoja) return hoja;
  }
  return (await caches.match(SIN_CONEXION)) ?? Response.error();
}

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  // Los estilos guardados, solo si no hay red (con red, los de siempre).
  if (peticion.method === "GET" && new URL(peticion.url).pathname.startsWith("/_next/static/css/")) {
    evento.respondWith(fetch(peticion).catch(() => caches.match(peticion).then((r) => r ?? Response.error())));
    return;
  }
  // Solo las pantallas (navegar); fotos, datos y lo demás, como si no existiera.
  if (peticion.mode !== "navigate") return;
  evento.respondWith(fetch(peticion).catch(() => sinRed(peticion)));
});
