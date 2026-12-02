import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
// Los estilos del mapa van aquí, con todos, y no en el componente del mapa: si llegan al entrar en una salida, el móvil
// se queda esperándolos antes de enseñar la pantalla (hasta 13 s medidos). Son 11 KB.
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { RegistrarSw } from "@/components/registrar-sw";
import { Medidor } from "@/components/medidor";
import { entorno, VERSION } from "@/lib/novedades";

// Letra de la app: Barlow para leer (clara y ancha, se lee bien con vista cansada) y Barlow Condensed para los
// titulares, con aire de dorsal de carreras. Se sirven desde la propia app: nada se pide a Google al abrirla.
const texto = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--fuente-texto", display: "swap" });
const titular = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800", "900"], style: ["normal", "italic"], variable: "--fuente-titular", display: "swap" });

// Dirección del sitio para las vistas previas de los enlaces (Facebook, WhatsApp): sin ella saldrían con «localhost».
const sitio =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3002");

export const metadata: Metadata = {
  metadataBase: new URL(sitio),
  openGraph: { siteName: "Jauría", locale: "es_ES", type: "website" },
  title: { default: "Jauría · la app para rodar en grupo", template: "%s · Jauría" },
  description: "Salidas, chat, encuestas, cuotas y carné digital para motoclubs y grupos moteros. Todo lo del grupo de WhatsApp, pero ordenado.",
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
  // La barra del móvil, del color del fondo según el tema que tenga puesto el móvil.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f0ea" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a09" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function Marco({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${texto.variable} ${titular.variable}`}>
      <body className="min-h-dvh">
        {children}
        <RegistrarSw />
        <Medidor version={VERSION} entorno={entorno()} />
      </body>
    </html>
  );
}
