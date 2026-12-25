import type { NextConfig } from "next";

// De dónde puede cargar cosas la app (CSP). Lo propio, la base de datos (fotos y el segundo paso de la
// administración) y las teselas del mapa. Si alguien colara código en una página, no podría mandar nada fuera.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// El mismo sitio por websocket: «Fulano está escribiendo…» del chat (Realtime, sin guardar nada).
const supabaseDirecto = supabase.replace(/^http/, "ws");
// El almacén de las fotos (Cloudflare R2), si el sitio lo tiene.
const fotos = (process.env.NEXT_PUBLIC_FOTOS_URL ?? "").replace(/\/+$/, "");
const enDesarrollo = process.env.NODE_ENV !== "production";
// El mapa de España (Protomaps): por defecto, junto a las fotos; se lee a trozos con fetch.
const mapa = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_MAPA_URL || fotos || "x:").origin.replace(/^null$/, "");
  } catch {
    return "";
  }
})();
// El mapa en trocitos guardados cerca de cada usuario (el Worker de `cloudflare/mapa`): `NEXT_PUBLIC_MAPA_TESELAS` o,
// por defecto, el dominio de las fotos con «mapa» en vez de «fotos» (fotos-pruebas.jauria.club → mapa-pruebas.jauria.club).
const teselas = (() => {
  try {
    const t = process.env.NEXT_PUBLIC_MAPA_TESELAS || (/^https:\/\/fotos([.-])/.test(fotos) ? fotos.replace(/^https:\/\/fotos/, "https://mapa") : "");
    return t ? new URL(t).origin : "";
  } catch {
    return "";
  }
})();

// Una versión publicable sin las claves de la base de datos sale rota entera (pasó el 27/11/2026: la app se construyó
// fuera de Vercel y todas las páginas dieron MIDDLEWARE_INVOCATION_FAILED). Mejor que la construcción falle y no se
// publique nada.
if (!enDesarrollo && (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
  throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY: no se construye una app que saldría rota.");
}
const CSP = [
  "default-src 'self'",
  // Next mete scripts en línea al montar la página; en desarrollo, además, evalúa código.
  // Cloudflare Turnstile: el control antirrobots de «Quiero unirme» y «Crea tu club» (script y su recuadro).
  `script-src 'self' 'unsafe-inline'${enDesarrollo ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com https://accounts.google.com/gsi/client`,
  // «Continuar con Google» en «Entrar»: el botón y la ventana de Google (lo que pide su guía).
  "frame-src https://challenges.cloudflare.com https://accounts.google.com/gsi/",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  `img-src 'self' data: blob: ${supabase}${fotos ? ` ${fotos}` : ""}${teselas ? ` ${teselas}` : ""} https://servicios.idee.es https://www.ign.es https://tile.openstreetmap.org`,
  "font-src 'self' data:",
  // Los mensajes de voz de la radio de la ruta, del mismo almacén que las fotos (y el sonido vacío que la enciende).
  `media-src 'self' data: blob: ${supabase}${fotos ? ` ${fotos}` : ""}`,
  `connect-src 'self' ${supabase}${supabaseDirecto ? ` ${supabaseDirecto}` : ""}${mapa ? ` ${mapa}` : ""}${teselas ? ` ${teselas}` : ""}${enDesarrollo ? " ws:" : ""} https://routing.openstreetmap.de https://valhalla1.openstreetmap.de https://challenges.cloudflare.com https://accounts.google.com/gsi/`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  // Nada de código metido en atributos («onclick=», «onerror=»…): si alguien colara HTML, no se ejecutaría.
  "script-src-attr 'none'",
].join("; ");

const config: NextConfig = {
  // Sin anunciar con qué está hecha la app.
  poweredByHeader: false,
  reactStrictMode: true,
  // Sin el distintivo de desarrollo de Next: tapa el menú de abajo cuando se enseña la app en local.
  devIndicators: false,
  // Para comprobar la versión publicable sin parar `npm run dev` (comparten carpeta si no): `npm run verificar:build`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Los formularios con fotos pasan del mega que admite Next por defecto. Las fotos llegan ya reducidas
  // desde el móvil (unos 300 KB cada una); 4 MB es también lo que admite el alojamiento.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    // Volver a una pantalla vista hace menos de 30 segundos es al momento (sin volver a pedirla al servidor). Lo que se
    // cambia con un botón (que llama a `revalidatePath`) borra esta memoria, así que no se ve nada viejo de uno mismo;
    // lo de los demás llega como mucho 30 s tarde (el chat y el directo se refrescan solos). 10/12/2026: «la app va
    // algo lentilla».
    staleTimes: { dynamic: 30, static: 180 },
  },
  // Las tarjetas para compartir (la de una salida y la del año) leen la letra de disco: que se publique con ellas.
  outputFileTracingIncludes: { "tarjeta.png": ["./lib/fuentes/*.ttf"], "tarjeta-del-anio": ["./lib/fuentes/*.ttf"] },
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
          { key: "Content-Security-Policy", value: CSP },
          // Solo por https, también en las visitas siguientes (dos años).
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // La ubicación (salidas en directo) y el micrófono (radio de la ruta) y la cámara (el código de barras de la nevera) solo para la propia app.
          { key: "Permissions-Policy", value: "geolocation=(self), microphone=(self), camera=(self), payment=()" },
        ],
      },
      { source: "/c/:club/unirse/:token", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/c/:club/entra/:token", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
};

export default config;
