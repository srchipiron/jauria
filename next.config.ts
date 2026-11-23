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
};

export default config;
