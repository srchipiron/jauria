import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
// Los estilos del mapa van aquí, con todos, y no en el componente del mapa: si llegan al entrar en una salida, el móvil
// se queda esperándolos antes de enseñar la pantalla (hasta 13 s medidos). Son 11 KB.
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { ReaplicarTema } from "@/components/reaplicar-tema";
import { RegistrarSw } from "@/components/registrar-sw";
import { Medidor } from "@/components/medidor";
import { entorno, VERSION } from "@/lib/novedades";

// Letra de la app: Barlow para leer (clara y ancha, se lee bien con vista cansada) y Barlow Condensed para los
// titulares, con aire de dorsal de carreras. Se sirven desde la propia app: nada se pide a Google al abrirla.
// Sin `preload`: si no, el móvil baja las 11 letras (165 KB) antes que la pantalla, aunque use 5 u 8. Medido el
// 3/12/2026 con móvil lento simulado: portada de 1,8 a 1,5 s, entrar de 1,1 a 0,6 s; la pantalla casi no salta (0,02).
const texto = Barlow({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--fuente-texto", display: "swap", preload: false, adjustFontFallback: false, fallback: ["Texto repuesto"] });
// Las letras de repuesto (mientras llegan las buenas) son «Texto repuesto» y «Titular repuesto» de globals.css. Las que
// hacía Next solo miraban Arial, que no hay en Linux (donde mide Google), y la de los titulares, en negrita cursiva y
// mayúsculas, salía un 12 % más ancha: el titular de «Clubes» y sus botones de provincia cambiaban de líneas al llegar la
// buena y la pantalla saltaba (0,18 en Lighthouse, 20/12/2026).
const titular = Barlow_Condensed({ subsets: ["latin"], weight: ["700", "800", "900"], style: ["normal", "italic"], variable: "--fuente-titular", display: "swap", preload: false, adjustFontFallback: false, fallback: ["Titular repuesto"] });

// Dirección del sitio para las vistas previas de los enlaces (Facebook, WhatsApp): sin ella saldrían con «localhost».
const sitio =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3002");

export const metadata: Metadata = {
  metadataBase: new URL(sitio),
  openGraph: { siteName: "Jauría", locale: "es_ES", type: "website" },
  title: { default: "Jauría · la app para rodar en grupo", template: "%s · Jauría" },
  description: "Salidas, chat, encuestas, cuotas y carné digital para motoclubs y grupos moteros. Quién va, punto de encuentro y ruta en el mapa.",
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

// Pone o quita `data-claro` en <html> y el color de la barra del móvil. `window.jauriaTema()` lo vuelve a aplicar
// (lo llama «Cómo se ve» en Perfil al cambiarlo). El nombre de la clave lo comparte `components/elegir-tema.tsx`.
const GUION_TEMA = `(function(){var m=window.matchMedia&&matchMedia("(prefers-color-scheme: light)");function a(){var t=null;try{t=localStorage.getItem("jauria:tema")}catch(e){}var c=t==="claro"||(t!=="oscuro"&&!!(m&&m.matches));var h=document.documentElement;if(c)h.setAttribute("data-claro","");else h.removeAttribute("data-claro");h.style.colorScheme=c?"light":"dark";var ms=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<ms.length;i++){ms[i].setAttribute("content",c?"#f4f0ea":"#0c0a09");}}window.jauriaTema=a;a();if(m&&m.addEventListener)m.addEventListener("change",a);document.addEventListener("DOMContentLoaded",a);})();`;

export default function Marco({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: el guion de abajo pone `data-claro` en <html> antes de que React llegue.
    <html lang="es" className={`${texto.variable} ${titular.variable}`} suppressHydrationWarning>
      <head>
        {/* Claro u oscuro antes de pintar nada (si no, se vería un fogonazo del otro tema): lo elegido en Perfil o, si no,
            lo que tenga el móvil, y sigue al móvil si cambia solo de día a noche. */}
        <script dangerouslySetInnerHTML={{ __html: GUION_TEMA }} />
      </head>
      <body className="min-h-dvh">
        {children}
        {/* Si React vuelve a montar la página entera al abrirla (pasa muy de vez en cuando), se lleva el tema: se repone. */}
        <ReaplicarTema />
        <RegistrarSw />
        <Medidor version={VERSION} entorno={entorno()} />
      </body>
    </html>
  );
}
