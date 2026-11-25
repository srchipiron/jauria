// Jauría · ayudante del navegador (service worker). Lo mínimo para que la app instalada (y la de las tiendas) no
// enseñe la página de error del navegador sin conexión: si una pantalla no se puede cargar, sale «Sin conexión».
// No guarda pantallas ni datos de nadie: todo lo demás va siempre a la red, como sin él.
// Al cambiar este fichero, subir VERSION para que los móviles tiren lo guardado antes.
const VERSION = "jauria-1";
const SIN_CONEXION = "/sin-conexion";
const GUARDADO = [SIN_CONEXION, "/icono.svg", "/iconos/icono-192.png"];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(GUARDADO)));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  // Solo las pantallas (navegar); fotos, datos y lo demás, como si no existiera.
  if (peticion.mode !== "navigate") return;
  evento.respondWith(fetch(peticion).catch(() => caches.match(SIN_CONEXION).then((r) => r ?? Response.error())));
});
