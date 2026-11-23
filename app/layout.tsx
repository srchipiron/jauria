import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Jauría · la app de tu motoclub", template: "%s · Jauría" },
  description: "Web pública, espacio privado de los socios, noticias y salidas de tu motoclub en un solo sitio.",
  applicationName: "Jauría",
  appleWebApp: { capable: true, title: "Jauría", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/icono.svg", type: "image/svg+xml" },
      { url: "/iconos/icono-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/iconos/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0c0a09",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function Marco({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
