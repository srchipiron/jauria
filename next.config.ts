import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  // Sin el distintivo de desarrollo de Next: tapa el menú de abajo cuando se enseña la app en local.
  devIndicators: false,
};

export default config;
