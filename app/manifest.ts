import type { MetadataRoute } from "next";

// Lo que lee el móvil para poder «instalar» la web en la pantalla de inicio.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jauría · la app de tu motoclub",
    short_name: "Jauría",
    description: "Noticias y salidas de tu motoclub.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0c0a09",
    theme_color: "#0c0a09",
    icons: [
      { src: "/iconos/icono-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/iconos/icono-adaptable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
