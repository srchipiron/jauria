import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // Sin el distintivo de desarrollo de Next: tapa el menú de abajo cuando se enseña la app en local.
  devIndicators: false,
  // Para comprobar la versión publicable sin parar `npm run dev` (comparten carpeta si no): `npm run verificar:build`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default config;
