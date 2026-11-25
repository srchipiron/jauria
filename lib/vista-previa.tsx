import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import { iconoSvg } from "@/lib/lobo";

/** El lobo de Jauría, para el pie de la tarjeta. */
const ICONO = `data:image/svg+xml;utf8,${encodeURIComponent(iconoSvg())}`;

// Vistas previas (Open Graph) de los enlaces que se comparten en Facebook, WhatsApp y demás: una tarjeta de 1200×630
// con el color del club, como un cartel de carrera. Las fotos del almacén son WebP y el generador no lo admite, así
// que la tarjeta es tipográfica.

export const TAMANO_VISTA_PREVIA = { width: 1200, height: 630 };

/** Cliente sin sesión: la vista previa solo enseña lo que es público. */
export function clienteAnonimo() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Un color del club que se pueda usar sin miedo (si no es un #rrggbb, el naranja de Jauría). */
function colorSeguro(color: string | null | undefined) {
  return color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#f97316";
}

/** Mezcla dos colores #rrggbb: `cuanto` es lo que pone el primero (0 a 1). */
function mezclar(a: string, b: string, cuanto: number) {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(n(a, i) * cuanto + n(b, i) * (1 - cuanto)).toString(16).padStart(2, "0")).join("")}`;
}

export function tarjetaVistaPrevia({
  color,
  arriba,
  titulo,
  lineas,
  sello,
}: {
  color?: string | null;
  /** Pequeño, arriba: el nombre del club. */
  arriba: string;
  titulo: string;
  /** Hasta tres líneas de datos (fecha, sitio…). */
  lineas: string[];
  /** La etiqueta de color: «Salida abierta», «Motoclub»… */
  sello: string;
}) {
  const c = colorSeguro(color);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          // Color del club mezclado con el fondo oscuro (opaco: con transparencia, la esquina salía casi blanca).
          background: `linear-gradient(135deg, ${mezclar(c, "#0b0908", 0.38)} 0%, #0b0908 55%, #0b0908 100%)`,
          color: "#fbfaf9",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Franjas en diagonal, como un dorsal. */}
        <div
          style={{
            position: "absolute",
            right: -120,
            top: -60,
            width: 560,
            height: 260,
            transform: "rotate(-18deg)",
            backgroundImage: `repeating-linear-gradient(90deg, ${c} 0 22px, transparent 22px 44px)`,
            opacity: 0.35,
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 14, height: 54, background: c, transform: "skewX(-12deg)" }} />
          <div style={{ fontSize: 36, fontWeight: 700, color: "#e7e1dc" }}>{arriba}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex" }}>
            <div style={{ background: c, color: "#0b0908", fontSize: 30, fontWeight: 800, padding: "8px 22px", borderRadius: 999 }}>{sello}</div>
          </div>
          <div
            style={{
              fontSize: titulo.length > 34 ? 72 : 92,
              fontWeight: 900,
              fontStyle: "italic",
              textTransform: "uppercase",
              lineHeight: 0.95,
              letterSpacing: -1,
              maxWidth: 1060,
            }}
          >
            {titulo}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {lineas.slice(0, 3).map((l) => (
              <div key={l} style={{ fontSize: 36, color: "#e7e1dc" }}>
                {l}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, color: "#cdc6bf" }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={ICONO} width={52} height={52} />
          Jauría · la app para rodar en grupo
        </div>
      </div>
    ),
    TAMANO_VISTA_PREVIA,
  );
}
