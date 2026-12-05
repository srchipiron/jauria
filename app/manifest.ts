import type { MetadataRoute } from "next";

// Lo que lee el móvil para poder «instalar» la web en la pantalla de inicio.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jauría · la app para rodar en grupo",
    short_name: "Jauría",
    description: "Salidas, chat, rangos y carné para tu club, tu grupo o tus amigos moteros.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0c0a09",
    theme_color: "#0c0a09",
    // Compartir una ruta desde otra app del móvil (Kurviger, Calimoto, Wikiloc, el gestor de ficheros…): Jauría sale en
    // el menú «Compartir» de Android con la app instalada y abre «Crear salida con esta ruta» (app/compartir-ruta).
    share_target: {
      action: "/compartir-ruta/recibir",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "titulo",
        text: "texto",
        url: "enlace",
        // Cada app llama al GPX a su manera (y Android a veces no sabe qué es): se aceptan todas y se comprueba al leerlo.
        files: [{ name: "gpx", accept: [".gpx", "application/gpx+xml", "application/gpx", "application/xml", "text/xml", "application/octet-stream"] }],
      },
    },
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-adaptable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
