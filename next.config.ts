import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // Sin el distintivo de desarrollo de Next: tapa el menú de abajo cuando se enseña la app en local.
  devIndicators: false,
  // Para comprobar la versión publicable sin parar `npm run dev` (comparten carpeta si no): `npm run verificar:build`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Los formularios con fotos pasan del mega que admite Next por defecto. Las fotos llegan ya reducidas
  // desde el móvil (unos 300 KB cada una); 4 MB es también lo que admite el alojamiento.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Cabeceras de seguridad: no se mete la app dentro de otra web, el navegador no adivina tipos de fichero,
  // y el enlace de una invitación (que lleva su secreto) no se cuela a otras webs.
  async headers() {
    return [
      {
        source: "/:ruta*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      { source: "/c/:club/unirse/:token", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
};

export default config;
